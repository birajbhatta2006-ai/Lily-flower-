
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');

const TAU = Math.PI * 2;
const ease = x => (x = x < 0 ? 0 : x > 1 ? 1 : x) * x * (3 - 2 * x);

let W, H, S, ox, oy;
let t0 = performance.now(), last = 0, nb = 3;

function resize() {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth;
    H = innerHeight;
    cv.width = W * d;
    cv.height = H * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);

    S = Math.min(W / 700, H / 720);
    ox = W / 2;
    oy = H * .97;
}

addEventListener('resize', resize);
resize();

/* ---------- Palettes ---------- */

function mixc(r, x) {
    const p = x * (r.length - 1);
    const i = Math.min(r.length - 2, p | 0);
    const f = p - i;
    return r[i].map((v, k) =>
        (v + (r[i + 1][k] - v) * f) | 0
    ).join();
}

const mkPal = (ramp, K, a, x) => Object.assign({
    c: Array.from({ length: K }, (_, i) =>
        `rgba(${mixc(ramp, i / (K - 1))},${a})`
    ),
    h: Array.from({ length: K }, (_, i) =>
        `rgba(${mixc(ramp, i / (K - 1)).split(',').map(v => v * 1 + (255 - v) * .4 | 0)},.5)`
    )
}, x);

const PINK = mkPal(
    [[198,208,54],[236,140,30],[204,28,66],[200,22,60],[218,40,86],[250,130,162]],
    18, .8,
    {
        g: [[0,'#a9b32f'],[.14,'#c9782a'],[.32,'#a8173f'],[.7,'#8f1040'],[1,'#c43a6e']],
        hair: 1,
        dot: 'rgba(88,4,32,.8)',
        dot2: 'rgba(150,14,52,.65)'
    }
);

const BUDP = mkPal(
    [[140,165,48],[185,198,58],[212,206,72],[180,190,56],[130,158,44]],
    10, .85,
    {
        g: [[0,'#7f9a30'],[1,'#b9c24a']],
        hair: 1
    }
);

const LEAF = mkPal(
    [[150,190,84],[72,132,52],[40,102,42],[28,80,34],[56,108,48]],
    10, .85,
    {
        g: [[0,'#3c7a34'],[1,'#173d1c']]
    }
);

/* ---------- Petals ---------- */

const hs = n => {
    n = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return n - Math.floor(n);
};

function mkP(tr, a, L, W, curl, droop, sd) {
    const M = 14, xs = [], ys = [];
    const c = Math.cos(a), s = Math.sin(a);

    for (let j = 0; j <= M; j++) {
        const t = j / M;
        const r = L * t;
        const b = curl * L * (.55 * t * t + .45 * t * t * t)
            + Math.sin(t * 8 + sd) * 2.2 * t;
        const p = tr(r * c - b * s, r * s + b * c);
        xs.push(p[0]);
        ys.push(p[1] + droop * L * t * t);
    }

    return { xs, ys, M, W, sd };
}

function drawPetal(p, pal, dots, bias) {
    const { xs, ys, M, W, sd } = p;
    const nx = [], ny = [], w = [], n = pal.c.length;

    for (let j = 0; j <= M; j++) {
        const a = j ? j - 1 : 0;
        const b = j < M ? j + 1 : M;
        const dx = xs[b] - xs[a];
        const dy = ys[b] - ys[a];
        const l = Math.hypot(dx, dy) || 1;
        const t = j / M;

        nx[j] = -dy / l;
        ny[j] = dx / l;

        w[j] = W * Math.pow(Math.sin(Math.PI * Math.pow(t, .72)), .75)
            * (1 + .1 * Math.sin(t * 15 + sd) + .06 * Math.sin(t * 31 + sd * 2));
    }

    const sh = -(nx[M >> 1] * .6 + ny[M >> 1] * .8);

    const Q = (t, u, tj) => {
        const q = .03 + .72 * t + .2 * u * u * (.4 + t)
            + bias + tj + sh * u * .15
            - Math.max(0, 1 - Math.abs(u) / .3) * (1 - t) * .9;

        return (q < 0 ? 0 : q > .999 ? .999 : q) * n | 0;
    };

    const g = ctx.createLinearGradient(xs[0], ys[0], xs[M], ys[M]);
    pal.g.forEach(([o, c]) => g.addColorStop(o, c));

    ctx.beginPath();

    for (let j = 0; j <= M; j++) {
        const x = xs[j] - nx[j] * w[j];
        const y = ys[j] - ny[j] * w[j];
        j ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }

    for (let j = M; j >= 0; j--) {
        ctx.lineTo(
            xs[j] + nx[j] * w[j],
            ys[j] + ny[j] * w[j]
        );
    }

    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();

    const B = pal.c.map(() => new Path2D());
    const N = 42;

    for (let i = 0; i < N; i++) {
        const h = hs(i + sd * 13);
        const u = Math.max(-1, Math.min(1, -1 + 2 * i / (N - 1) + (h - .5) * .05));
        const tj = (h - .5) * .07;
        let px, py;

        for (let j = 0; j <= M; j++) {
            const x = xs[j] + nx[j] * u * w[j];
            const y = ys[j] + ny[j] * u * w[j];

            if (j) {
                const P = B[Q((j - .5) / M, u, tj)];
                P.moveTo(px, py);
                P.lineTo(x, y);
            }

            px = x;
            py = y;
        }
    }

    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';

    B.forEach((P, i) => {
        ctx.strokeStyle = pal.c[i];
        ctx.stroke(P);
    });

    if (p.dots && pal.dot) {
        const D = [new Path2D(), new Path2D()];

        for (const [t, u, s, k] of dots) {
            const f = t * M;
            const j = f | 0;
            const j2 = Math.min(M, j + 1);
            const r = f - j;

            const X = xs[j] + (xs[j2] - xs[j]) * r;
            const Y = ys[j] + (ys[j2] - ys[j]) * r;
            const ww = w[j] + (w[j2] - w[j]) * r;

            const x = X + nx[j] * u * ww;
            const y = Y + ny[j] * u * ww;
            const q = s / 2;

            D[k].moveTo(x + q, y);
            D[k].arc(x, y, q, 0, TAU);
        }

        ctx.fillStyle = pal.dot;
        ctx.fill(D[0]);
        ctx.fillStyle = pal.dot2;
        ctx.fill(D[1]);
    }
}

/* ---------- Flower ---------- */

const OFF = [-150,-90,-30,30,90,150].map(d => d * Math.PI / 180);
const LEN = [1,.94,1.04,.97,1.02,.93];

let s0 = 7;
const rn = () => (s0 = s0 * 16807 % 2147483647) / 2147483647;

const DOTS = Array.from({ length: 6 }, () =>
    OFF.map(() =>
        Array.from({ length: 110 }, () => [
            .08 + .8 * Math.pow(rn(), 1.2),
            (rn() + rn() - 1) * .85,
            1 + rn() * rn() * 3,
            rn() < .35 ? 1 : 0
        ])
    )
);

function stamens(tr, sz, o, tm, id) {
    if (o < .3) return;

    const e = ease((o - .3) / .7);
    ctx.lineCap = 'round';

    for (let k = 0; k < 7; k++) {
        const ps = k == 6;
        const a = ps ? .02 : (k - 2.5) * .2;
        const len = sz * (ps ? 122 : 98) * e;
        const bd = (ps ? .12 : .22) * len * (k % 2 ? 1 : -.5)
            + Math.sin(tm * 1.2 + k + id) * 2.5;

        const P = t => tr(
            len * t * Math.cos(a),
            len * t * Math.sin(a) + bd * t * t
        );

        const pts = [];
        for (let j = 0; j <= 10; j++) pts.push(P(j / 10));

        for (const [c, lw] of [
            [ps ? 'rgb(150,190,60)' : 'rgb(170,190,50)', 3],
            [ps ? 'rgb(200,225,100)' : 'rgb(225,235,110)', 1.3]
        ]) {
            ctx.beginPath();
            pts.forEach((q, j) =>
                j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])
            );
            ctx.strokeStyle = c;
            ctx.lineWidth = lw;
            ctx.stroke();
        }

        const e1 = P(1);

        if (ps) {
            ctx.beginPath();
            ctx.arc(e1[0], e1[1], 3.8, 0, TAU);
            ctx.fillStyle = '#6fae3a';
            ctx.fill();
        } else {
            const e0 = P(.76);
            ctx.beginPath();
            ctx.moveTo(e0[0], e0[1]);
            ctx.lineTo(e1[0], e1[1]);

            ctx.strokeStyle = 'rgb(168,72,18)';
            ctx.lineWidth = 7;
            ctx.stroke();

            ctx.strokeStyle = 'rgb(238,138,34)';
            ctx.lineWidth = 4.3;
            ctx.stroke();

            ctx.strokeStyle = 'rgba(255,200,90,.8)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
        }
    }
}

function flower(c, F, b, tm, id, pal, dots, st) {
    if (b <= 0) return;

    const o = ease(b);
    const rot = F.dir * Math.PI / 180 + Math.sin(tm * .8 + id) * .03;
    const sy = .82;
    const cr = Math.cos(rot), sr = Math.sin(rot);
    const cx = c[0], cy = c[1], sz = F.sz;

    const tr = (x, y) => {
        y *= sy;
        return [cx + x * cr - y * sr, cy + x * sr + y * cr];
    };

    for (const k of [0,5,1,4,2,3]) {
        const off = OFF[k];
        const a = off * (.14 + .86 * o) + Math.sin(tm * 1.3 + k + id) * .03 * o;

        drawPetal(
            mkP(
                tr, a,
                sz * (60 + 56 * o) * LEN[k],
                sz * (11 + 19 * o) * (k % 2 ? 1.1 : .9),
                Math.sign(off) * (.04 + .5 * o) * (1 + .18 * Math.sin(tm * 1.1 + k)),
                .15 * o,
                k + id * 5
            ),
            pal,
            dots && dots[k],
            k % 2 ? .03 : -.03
        );
    }

    if (st) stamens(tr, sz, o, tm, id);
}

/* ---------- Plant ---------- */

function bez(p, t) {
    const u = 1 - t;
    const a = u * u * u;
    const b = 3 * u * u * t;
    const c = 3 * u * t * t;
    const d = t * t * t;

    return [
        a*p[0][0] + b*p[1][0] + c*p[2][0] + d*p[3][0],
        a*p[0][1] + b*p[1][1] + c*p[2][1] + d*p[3][1]
    ];
}

const ST = [
    {p:[[-6,0],[-10,-90],[-90,-110],[-150,-200]],a:.2,d:3.6,w:7},
    {p:[[6,0],[20,-80],[100,-90],[150,-170]],a:.5,d:3.6,w:7},
    {p:[[-3,0],[-20,-220],[-60,-330],[-110,-400]],a:.8,d:4.2,w:7},
    {p:[[3,0],[30,-200],[90,-280],[120,-360]],a:1.1,d:4.4,w:7},
    {p:[[0,0],[-5,-300],[15,-420],[10,-520]],a:1.6,d:4.6,w:6},
    {p:[[2,0],[40,-260],[70,-460],[80,-590]],a:2,d:4.6,w:5},
    {p:[[-2,0],[-30,-300],[-55,-480],[-60,-610]],a:2.4,d:4.4,w:5}
];

const FL = [
    {st:4,dir:-92,sz:1.05},
    {st:2,dir:-150,sz:1.28},
    {st:0,dir:175,sz:1.25},
    {st:1,dir:12,sz:1.2},
    {st:3,dir:-25,sz:1.34}
];

const BUD = [
    {st:5,dir:-70,sz:1.3},
    {st:6,dir:-105,sz:1.15}
];

const LV = [
    {s:2,u:.06,a:-2.65,L:200,W:28,c:.35},
    {s:3,u:.08,a:-.45,L:190,W:26,c:-.3},
    {s:0,u:.14,a:-2.2,L:160,W:22,c:.3},
    {s:1,u:.16,a:-.8,L:150,W:20,c:-.3},
    {s:4,u:.1,a:-2.0,L:170,W:22,c:.3},
    {s:5,u:.12,a:-.9,L:150,W:19,c:-.3}
];

function stem(p, g, lw) {
    if (g <= 0) return;

    const n = 26, pts = [];

    for (let i = 0; i <= n; i++) {
        pts.push(bez(p, g * i / n));
    }

    [
        'rgba(28,84,34,.95)',
        'rgba(52,120,44,.9)',
        'rgba(88,150,60,.85)',
        'rgba(52,120,44,.9)',
        'rgba(28,84,34,.95)'
    ].forEach((c, k) => {
        ctx.beginPath();
        const o = (k - 2) * lw * .3;

        pts.forEach((q, i) => {
            const a = pts[Math.max(0, i - 1)];
            const b = pts[Math.min(n, i + 1)];
            const dx = b[0] - a[0];
            const dy = b[1] - a[1];
            const l = Math.hypot(dx, dy) || 1;
            const x = q[0] - dy / l * o;
            const y = q[1] + dx / l * o;

            i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        });

        ctx.strokeStyle = c;
        ctx.lineWidth = lw * .34;
        ctx.stroke();
    });
}

const PS = [], FC = [];

function burst(x, y, n) {
    for (let i = 0; i < n; i++) {
        PS.push({
            x: x + (Math.random() - .5) * 30,
            y: y + (Math.random() - .5) * 30,
            vx: (Math.random() - .5) * 14,
            vy: -10 - Math.random() * 22,
            l: 0,
            m: 2.5 + Math.random() * 2.5
        });
    }
}

/* ---------- Animation loop ---------- */

function frame(now) {
    requestAnimationFrame(frame);

    const dt = Math.min(.05, (now - last) / 1000);
    last = now;

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    const T = (now - t0) / 1000;
    const tm = now / 1000;

    if (T > nb) {
        nb = T + .5 + Math.random() * 1.2;
        const f = FC[(Math.random() * FC.length) | 0];
        if (f) burst(f[0], f[1], 5);
    }

    const wind = 8 * (Math.sin(tm * .8) + .5 * Math.sin(tm * 1.9 + 2));

    const sp = ST.map(s =>
        s.p.map(([x,y]) => [
            x + wind * Math.pow(-y / 300, 1.5),
            y
        ])
    );

    const gr = ST.map((s,i) => ease((T - s.a) / s.d));

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(S, S);

    LV.forEach((l,i) => {
        const s = ST[l.s];
        const g = ease((T - s.a - s.d * (l.u * .75 + .1)) / 2.5);

        if (g <= 0 || gr[l.s] < l.u) return;

        const p = bez(sp[l.s], l.u);

        drawPetal(
            mkP(
                (a,b) => [p[0]+a,p[1]+b],
                l.a + Math.sin(tm*.9+i)*.04,
                l.L*g, l.W*g, l.c, .3, i
            ),
            LEAF,
            null,
            0
        );
    });

    ST.forEach((s,i) => stem(sp[i], gr[i], s.w));

    BUD.forEach((F,i) => {
        const s = ST[F.st];
        const g = ease((T - s.a - s.d) / 2);

        if (g > 0) {
            flower(
                bez(sp[F.st],1),
                {dir:F.dir,sz:F.sz*g},
                .02,tm,i+7,BUDP,null,false
            );
        }
    });

    FC.length = 0;

    FL.forEach((F,i) => {
        const b = (T - ST[F.st].a - ST[F.st].d) / 5;
        const c = bez(sp[F.st],1);

        flower(c,F,b,tm,i,PINK,DOTS[i],true);

        if (b > 0) FC.push(c);
    });

    for (let i = PS.length - 1; i >= 0; i--) {
        const p = PS[i];
        p.l += dt;

        if (p.l > p.m) {
            PS.splice(i,1);
            continue;
        }

        p.x += (p.vx + Math.sin(tm+i)*6)*dt;
        p.y += p.vy*dt;

        const a = Math.sin(Math.PI*p.l/p.m);

        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255,214,120,${a*.9})`;
        ctx.beginPath();
        ctx.arc(p.x,p.y,1.6+a,0,TAU);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
    }

    ctx.restore();
}

requestAnimationFrame(frame);

addEventListener('pointerdown', () => {
    t0 = performance.now();
    nb = 3;
    PS.length = 0;
});
