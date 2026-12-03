// All passes render into the same p5 WebGL canvas.
export function program(gl, vert, frag) {
  const is2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
  if (is2) {
    vert = '#version 300 es\n' + vert.replaceAll('attribute ', 'in ').replaceAll('varying ', 'out ');
    frag = '#version 300 es\n' + frag.replace(/precision (?:lowp|mediump|highp) float;/, '$&\nout vec4 outputLight;')
      .replaceAll('varying ', 'in ').replaceAll('gl_FragColor', 'outputLight').replaceAll('texture2D(', 'texture(');
  }
  function compile(type, text) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(message || 'Could not compile the light shader');
    }
    return shader;
  }
  const vertex = compile(gl.VERTEX_SHADER, vert);
  const fragment = compile(gl.FRAGMENT_SHADER, frag);
  const result = gl.createProgram();
  gl.attachShader(result, vertex);
  gl.attachShader(result, fragment);
  gl.linkProgram(result);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(result, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(result));
  return result;
}

const QUAD = [
  'attribute vec2 corner;',
  'varying vec2 tex;',
  'void main(){tex=corner*.5+.5;gl_Position=vec4(corner,0.,1.);}',
].join('\n');

const BLUR = [
  'precision mediump float;',
  'uniform sampler2D plane;',
  'uniform vec2 delta;',
  'uniform float isolate;',
  'varying vec2 tex;',
  'vec3 readLight(vec2 at){',
  ' vec3 c=texture2D(plane,at).rgb;',
  ' float intensity=max(c.r,max(c.g,c.b));',
  ' return c*mix(1.,smoothstep(.38,.92,intensity),isolate);',
  '}',
  'void main(){',
  ' vec3 c=readLight(tex)*.227027;',
  ' c+=(readLight(tex+delta*1.384615)+readLight(tex-delta*1.384615))*.316216;',
  ' c+=(readLight(tex+delta*3.230769)+readLight(tex-delta*3.230769))*.070270;',
  ' gl_FragColor=vec4(c,1.);',
  '}',
].join('\n');

const COMPOSITE = `precision mediump float;
varying vec2 tex;
uniform sampler2D sharp;
uniform sampler2D bloom;
uniform float paper;
uniform float clock;
void main() {
  vec3 base = texture2D(sharp, tex).rgb;
  vec3 glow = texture2D(bloom, tex).rgb;
  float vignette = 1.0 - .16 * smoothstep(.28,.76,length(tex-.5));
  vec3 rich = (base + glow * .44 * (1.0-base*.65)) * vignette;
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))) - .5;
  gl_FragColor = vec4(clamp(mix(rich,base,paper*.96)+grain*.010,0.,1.),1.);
}`;

function target(gl, width, height, withDepth = false) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const buffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  let depth = null;
  if (withDepth) {
    depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.bindRenderbuffer(gl.RENDERBUFFER, null);
  }
  const usable = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  return { texture, buffer, depth, width, height, usable };
}

export function sceneLight(gl) {
  const blur = program(gl, QUAD, BLUR);
  const combine = program(gl, QUAD, COMPOSITE);
  const uniform = (on, name) => gl.getUniformLocation(on, name);
  const loc = {
    delta: uniform(blur, 'delta'), isolate: uniform(blur, 'isolate'), plane: uniform(blur, 'plane'),
    paper: uniform(combine, 'paper'),
    clock: uniform(combine, 'clock'), sharp: uniform(combine, 'sharp'), bloom: uniform(combine, 'bloom'),
  };
  const corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
  const blurCorner = gl.getAttribLocation(blur, 'corner');
  const finalCorner = gl.getAttribLocation(combine, 'corner');
  let scene, horizontal, vertical;
  let enabled = true;
  let width = 0, height = 0;

  function destroy(item) {
    if (!item) return;
    if (item.depth) gl.deleteRenderbuffer(item.depth);
    gl.deleteFramebuffer(item.buffer);
    gl.deleteTexture(item.texture);
  }

  function ensure() {
    const w = gl.drawingBufferWidth;
    const h = gl.drawingBufferHeight;
    if (w === width && h === height) return;
    width = w; height = h;
    destroy(scene); destroy(horizontal); destroy(vertical);
    gl.activeTexture(gl.TEXTURE0);
    scene = target(gl, w, h, true);
    const bw = Math.max(1, Math.round(w * .40)), bh = Math.max(1, Math.round(h * .40));
    horizontal = target(gl, bw, bh);
    vertical = target(gl, bw, bh);
    enabled = scene.usable && horizontal.usable && vertical.usable;
  }

  function place(item, on, index) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, item?.buffer ?? null);
    gl.viewport(0, 0, item?.width ?? width, item?.height ?? height);
    gl.useProgram(on);
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, 2, gl.FLOAT, false, 0, 0);
  }

  function blit(from, to, x, y, filter) {
    place(to, blur, blurCorner);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, from.texture);
    gl.uniform1i(loc.plane, 0);
    gl.uniform2f(loc.delta, x, y);
    gl.uniform1f(loc.isolate, filter);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(blurCorner);
  }

  return {
    begin() {
      ensure();
      gl.bindFramebuffer(gl.FRAMEBUFFER, enabled ? scene.buffer : null);
      gl.viewport(0, 0, width, height);
    },
    end(view, time) {
      if (!enabled) return;
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      blit(scene, horizontal, 1.28 / horizontal.width, 0, 1);
      blit(horizontal, vertical, 0, 1.22 / vertical.height, 0);
      place(null, combine, finalCorner);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, scene.texture);
      gl.uniform1i(loc.sharp, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, vertical.texture);
      gl.uniform1i(loc.bloom, 1);
      gl.uniform1f(loc.paper, view.paper);
      gl.uniform1f(loc.clock, time);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disableVertexAttribArray(finalCorner);
      gl.activeTexture(gl.TEXTURE0);
    },
  };
}
