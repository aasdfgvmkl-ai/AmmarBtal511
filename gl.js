'use strict';
/* محرك WebGL صغير: مجسمات مبنية بالكود، إضاءة، خامات مموّهة/معدنية، وظلال. */
const M = {
  id: () => [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1],
  mul(a, b) {                                   // أعمدة (column-major)
    const o = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c*4+r] = a[r]*b[c*4] + a[4+r]*b[c*4+1] + a[8+r]*b[c*4+2] + a[12+r]*b[c*4+3];
    return o;
  },
  chain(...m) { return m.reduce(M.mul); },
  move: (x, y, z) => [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1],
  scale: (x, y = x, z = x) => [x,0,0,0, 0,y,0,0, 0,0,z,0, 0,0,0,1],
  rx(a) { const c = Math.cos(a), s = Math.sin(a); return [1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]; },
  ry(a) { const c = Math.cos(a), s = Math.sin(a); return [c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]; },
  rz(a) { const c = Math.cos(a), s = Math.sin(a); return [c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]; },
  persp(fovy, asp, n = .1, f = 100) {
    const t = 1 / Math.tan(fovy / 2);
    return [t/asp,0,0,0, 0,t,0,0, 0,0,(f+n)/(n-f),-1, 0,0,2*f*n/(n-f),0];
  }
};

const Geo = {
  /* كل دالة تضيف مثلثات [x,y,z,nx,ny,nz,r,g,b] */
  push(out, p, n, c) { out.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2]); },
  quad(out, p, n, c) { [0,1,2,0,2,3].forEach(i => Geo.push(out, p[i], n[i] || n[0], c)); },
  box(out, x, y, z, w, h, d, c) {
    const a = [w/2, h/2, d/2], o = [x, y, z];
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
      const u = (k + 1) % 3, v = (k + 2) % 3, n = [0,0,0]; n[k] = s;
      const pt = (i, j) => { const p = o.slice(); p[k] += s*a[k]; p[u] += i*a[u]; p[v] += j*a[v]; return p; };
      Geo.quad(out, [pt(-1,-1), pt(1,-1), pt(1,1), pt(-1,1)], [n], c);
    }
  },
  /* أسطوانة/مخروط على المحور axis (0=x 1=y 2=z) */
  cyl(out, x, y, z, r1, r2, len, c, axis = 1, seg = 14) {
    const P = (a, r, h) => { const p = [0,0,0]; p[axis] = h; p[(axis+1)%3] = Math.cos(a)*r; p[(axis+2)%3] = Math.sin(a)*r; return [p[0]+x, p[1]+y, p[2]+z]; };
    const N = a => { const p = [0,0,0]; p[(axis+1)%3] = Math.cos(a); p[(axis+2)%3] = Math.sin(a); return p; };
    for (let i = 0; i < seg; i++) {
      const a = i/seg*6.2832, b = (i+1)/seg*6.2832;
      Geo.quad(out, [P(a,r1,-len/2), P(b,r1,-len/2), P(b,r2,len/2), P(a,r2,len/2)], [N(a), N(b), N(b), N(a)], c);
      for (const [r, h] of [[r1, -len/2], [r2, len/2]]) {
        const n = [0,0,0]; n[axis] = Math.sign(h);
        [P(0,0,h), P(a,r,h), P(b,r,h)].forEach(p => Geo.push(out, p, n, c));
      }
    }
  },
  ball(out, x, y, z, r, c, sy = 1, from = 0, seg = 12) {
    const P = (i, j) => { const t = from + (Math.PI - from) * 0 + i/seg*(Math.PI - from), f = j/seg*6.2832; return [Math.sin(t)*Math.cos(f), Math.cos(t), Math.sin(t)*Math.sin(f)]; };
    for (let i = 0; i < seg; i++) for (let j = 0; j < seg; j++) {
      const n = [P(i,j), P(i+1,j), P(i+1,j+1), P(i,j+1)];
      Geo.quad(out, n.map(v => [x+v[0]*r, y+v[1]*r*sy, z+v[2]*r]), n, c);
    }
  }
};

function Renderer(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
  if (!gl) return null;
  const vs = `attribute vec3 p,n,c;uniform mat4 P,Mv,Md;varying vec3 N,C,O;
    void main(){O=p;C=c;N=(Md*vec4(n,0.)).xyz;gl_Position=P*Mv*Md*vec4(p,1.);}`;
  const fs = `precision mediump float;varying vec3 N,C,O;uniform float camo,shine,glow,alpha,flatBlack;
    void main(){if(flatBlack>.5){gl_FragColor=vec4(0.,0.,0.,alpha);return;}
      vec3 n=normalize(N),L=normalize(vec3(.45,.8,.5));
      vec3 col=C;
      if(camo>.5){float k=sin(O.x*31.+sin(O.y*23.)*2.)+sin(O.y*27.+O.z*19.)+sin(O.z*33.+O.x*11.);
        col*=k>.8?.55:(k<-.8?1.35:1.);}
      float d=max(dot(n,L),0.),hemi=.5+.5*n.y;
      float s=pow(max(dot(reflect(-L,n),vec3(0.,0.,1.)),0.),18.)*shine;
      vec3 lit=col*(.28+.22*hemi+.7*d)+vec3(s);
      gl_FragColor=vec4(mix(lit,col*1.15,glow),alpha);}`;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog); gl.useProgram(prog);
  const loc = {};
  ['P','Mv','Md','camo','shine','glow','alpha','flatBlack'].forEach(k => loc[k] = gl.getUniformLocation(prog, k));
  const attr = ['p','n','c'].map(k => gl.getAttribLocation(prog, k));
  attr.forEach(a => gl.enableVertexAttribArray(a));
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  const cache = new WeakMap();
  function buffer(data) {
    let b = cache.get(data);
    if (!b) {
      b = { id: gl.createBuffer(), n: data.length / 9 };
      gl.bindBuffer(gl.ARRAY_BUFFER, b.id);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      cache.set(data, b);
    }
    return b;
  }
  let dpr = 1;
  return {
    resize(ratio) {
      dpr = ratio;
      const w = Math.max(1, canvas.clientWidth * dpr | 0), h = Math.max(1, canvas.clientHeight * dpr | 0);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
    },
    begin(P, view) {
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(loc.P, false, P); gl.uniformMatrix4fv(loc.Mv, false, view);
    },
    view(v) { gl.uniformMatrix4fv(loc.Mv, false, v); },
    clearDepth() { gl.clear(gl.DEPTH_BUFFER_BIT); },
    draw(data, model, o = {}) {
      const b = buffer(data);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.id);
      attr.forEach((a, i) => gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 36, i * 12));
      gl.uniformMatrix4fv(loc.Md, false, model);
      gl.uniform1f(loc.camo, o.camo ? 1 : 0);
      gl.uniform1f(loc.shine, o.shine || 0);
      gl.uniform1f(loc.glow, o.glow || 0);
      gl.uniform1f(loc.alpha, o.alpha === undefined ? 1 : o.alpha);
      gl.uniform1f(loc.flatBlack, o.shadow ? 1 : 0);
      gl.depthMask(!(o.alpha < 1));
      gl.drawArrays(gl.TRIANGLES, 0, b.n);
      gl.depthMask(true);
    }
  };
}
