// Landing: pincel (canvas a partir dos traços do SVG), desmontagem de 功 e carimbos.
(function () {
  var raiz = document.documentElement;
  var calmo = matchMedia("(prefers-reduced-motion: reduce)");
  var ESCALA = 1024, BASE = 900;

  // Ruído determinista: o mesmo caráter fica sempre igual, também ao redimensionar
  function acaso(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function ruido(semente, x) {
    var i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
    return acaso(semente * 57 + i) * (1 - s) + acaso(semente * 57 + i + 1) * s;
  }

  // Linha média suave (Catmull-Rom) com pontos a passo fixo, prolongada nas pontas
  function linhaMedia(txt) {
    var p = txt.split(" ").map(function (s) { return s.split(",").map(Number); });
    var a = p[0], b = p[1], y = p[p.length - 2], z = p[p.length - 1];
    function alem(o, d) { var l = Math.hypot(o[0] - d[0], o[1] - d[1]) || 1; return [o[0] + (o[0] - d[0]) / l * 60, o[1] + (o[1] - d[1]) / l * 60]; }
    p.unshift(alem(a, b)); p.push(alem(z, y));
    var fino = [];
    for (var i = 0; i < p.length - 1; i++) {
      var p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(p.length - 1, i + 2)];
      for (var k = 0; k < 16; k++) {
        var t = k / 16, t2 = t * t, t3 = t2 * t;
        fino.push([0, 1].map(function (e) { return .5 * (2 * p1[e] + (p2[e] - p0[e]) * t + (2 * p0[e] - 5 * p1[e] + 4 * p2[e] - p3[e]) * t2 + (3 * p1[e] - p0[e] - 3 * p2[e] + p3[e]) * t3); }));
      }
    }
    fino.push(p[p.length - 1]);
    var pts = [fino[0]], resto = 0, PASSO = 7;
    for (i = 1; i < fino.length; i++) {
      var A = fino[i - 1], B = fino[i], d = Math.hypot(B[0] - A[0], B[1] - A[1]);
      while (resto + d >= PASSO) { var q = (PASSO - resto) / d; A = [A[0] + (B[0] - A[0]) * q, A[1] + (B[1] - A[1]) * q]; pts.push(A); d = Math.hypot(B[0] - A[0], B[1] - A[1]); resto = 0; }
      resto += d;
    }
    return pts.map(function (v, n) {
      var u = pts[Math.max(0, n - 2)], w = pts[Math.min(pts.length - 1, n + 2)], l = Math.hypot(w[0] - u[0], w[1] - u[1]) || 1;
      return { x: v[0], y: v[1], nx: -(w[1] - u[1]) / l, ny: (w[0] - u[0]) / l };
    });
  }

  // Contorno do traço com a borda ligeiramente irregular, como tinta em papel
  function contorno(path, semente) {
    var total = path.getTotalLength(), n = Math.round(total / 6), c = new Path2D(), q = [];
    for (var i = 0; i < n; i++) q.push(path.getPointAtLength(total * i / n));
    for (i = 0; i < n; i++) {
      var a = q[(i + n - 1) % n], b = q[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      var j = (ruido(semente, i / 2.2) - .5) * 5 + (ruido(semente + 9, i / 9) - .5) * 6;
      var x = q[i].x - (b.y - a.y) / l * j, y = q[i].y + (b.x - a.x) / l * j;
      i ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.closePath();
    return c;
  }

  function Tinta(el, semente) {
    this.el = el;
    this.cor = getComputedStyle(el.querySelector("path")).fill;
    this.tracos = [].map.call(el.querySelectorAll("path"), function (p, i) {
      return { area: contorno(p, semente + i * 13), pts: linhaMedia(p.getAttribute("data-m")), s: semente + i * 31 };
    });
    this.tela = document.createElement("canvas");
    this.tela.setAttribute("aria-hidden", "true");
    this.feito = document.createElement("canvas");
    this.agora = document.createElement("canvas");
    el.appendChild(this.tela);
    this.medir();
    el.classList.add("pintada");
  }
  Tinta.prototype.medir = function () {
    var l = Math.min(1400, Math.max(2, Math.round(this.el.offsetWidth * Math.min(2, devicePixelRatio || 1))));
    if (l === this.lado) return false;
    this.lado = l;
    [this.tela, this.feito, this.agora].forEach(function (c) { c.width = c.height = l; });
    return true;
  };
  Tinta.prototype.traco = function (t, ate) {
    var g = this.agora.getContext("2d"), k = this.lado / ESCALA, P = t.pts, fim = Math.max(1, Math.round((P.length - 1) * ate));
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.lado, this.lado);
    g.save();
    g.setTransform(k, 0, 0, -k, 0, BASE * k);
    g.clip(t.area);
    g.lineCap = g.lineJoin = "round";
    g.strokeStyle = this.cor; g.lineWidth = 210;
    g.beginPath(); g.moveTo(P[0].x, P[0].y);
    for (var i = 1; i <= fim; i++) g.lineTo(P[i].x, P[i].y);
    g.stroke();
    // Pincel a secar: cerdas sem tinta, cada vez mais, para o fim do traço
    g.globalCompositeOperation = "destination-out";
    g.lineCap = "butt";
    var longo = Math.min(1, P.length / 80);
    for (var c = 0; c < 46; c++) {
      var o = (acaso(t.s + c * 3.1) - .5) * 104, aberto = false;
      g.lineWidth = .8 + acaso(t.s + c) * 3.2;
      g.strokeStyle = "rgba(0,0,0," + (.45 + acaso(t.s + c * 7) * .5) + ")";
      g.beginPath();
      for (i = 8; i <= fim; i++) {
        var u = i / P.length, seco = .97 - longo * .5 * Math.pow(u, 1.7);
        if (ruido(t.s + c * 17, i / 9) > seco) {
          var q = P[i], x = q.x + q.nx * o, y = q.y + q.ny * o;
          aberto ? g.lineTo(x, y) : g.moveTo(x, y); aberto = true;
        } else aberto = false;
      }
      g.stroke();
    }
    g.restore();
  };
  Tinta.prototype.mostrar = function (comAgora) {
    var g = this.tela.getContext("2d");
    g.clearRect(0, 0, this.lado, this.lado);
    g.drawImage(this.feito, 0, 0);
    if (comAgora) g.drawImage(this.agora, 0, 0);
  };
  Tinta.prototype.fixar = function (t) { this.traco(t, 1); this.feito.getContext("2d").drawImage(this.agora, 0, 0); };
  Tinta.prototype.tudo = function () {
    this.escrita = (this.escrita || 0) + 1; // interrompe uma escrita em curso
    this.feito.getContext("2d").clearRect(0, 0, this.lado, this.lado);
    this.tracos.forEach(this.fixar, this);
    this.mostrar(false);
    if (this.aoAcabar) { var f = this.aoAcabar; this.aoAcabar = null; f(); }
  };
  Tinta.prototype.escrever = function (acabou) {
    var eu = this, n = 0, ini = null, vez = this.escrita = (this.escrita || 0) + 1;
    this.aoAcabar = acabou;
    function quadro(agora) {
      if (vez !== eu.escrita) return;
      var t = eu.tracos[n], dura = 150 + t.pts.length * 2.7;
      if (ini === null) ini = agora;
      var u = (agora - ini) / dura;
      if (u >= 1) {
        eu.fixar(t); eu.mostrar(false); ini = agora + 70; n++;
        if (n === eu.tracos.length) { var f = eu.aoAcabar; eu.aoAcabar = null; if (f) f(); return; }
      } else if (u > 0) { eu.traco(t, u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2); eu.mostrar(true); }
      requestAnimationFrame(quadro);
    }
    requestAnimationFrame(quadro);
  };

  function aoVer(el, f, margem) {
    var o = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { o.disconnect(); f(); } }, { rootMargin: margem || "0px 0px -25% 0px" });
    o.observe(el);
  }

  var tintas = [];
  function iniciar() {
    var abertura = [], assinatura = document.querySelector(".selo-assinatura");
    document.querySelectorAll("[data-tinta]").forEach(function (el, i) {
      var t = new Tinta(el, 11 + i * 101), modo = el.getAttribute("data-tinta");
      tintas.push(t);
      if (calmo.matches || modo === "parado") t.tudo();
      else if (modo === "escrever") abertura.push(t);
      else aoVer(el, function () { t.escrever(); }, "0px 0px -35% 0px");
    });
    var carimbar = function () { assinatura.classList.add("carimbado"); };
    (function seguinte() { var t = abertura.shift(); t ? t.escrever(seguinte) : setTimeout(carimbar, calmo.matches ? 0 : 160); })();

    var linhagem = document.querySelector(".linhagem ol");
    var emColuna = matchMedia("(max-width: 860px)").matches;
    linhagem.querySelectorAll("li").forEach(function (li) {
      if (emColuna) li.style.setProperty("--i", 0);
      aoVer(emColuna ? li : linhagem, function () { li.classList.add("carimbado"); }, "0px 0px -18% 0px");
    });

    // 功 desmonta-se com a leitura
    if (!calmo.matches) {
      var palco = document.querySelector(".palco"), passos = [].slice.call(document.querySelectorAll(".passo"));
      palco.closest(".ideia-corpo").classList.add("com-passos");
      var marcar = function (p) {
        palco.setAttribute("data-passo", p.getAttribute("data-passo"));
        passos.forEach(function (x) { x.classList.toggle("ativo", x === p); });
      };
      marcar(passos[0]);
      var atual = passos[0], pedido = false;
      var seguir = function () {
        pedido = false;
        var linha = innerHeight * (emColuna ? .66 : .56), p = passos[0];
        passos.forEach(function (x) { if (x.getBoundingClientRect().top < linha) p = x; });
        if (p !== atual) marcar(atual = p);
      };
      addEventListener("scroll", function () { if (!pedido) { pedido = true; requestAnimationFrame(seguir); } }, { passive: true });
      seguir();
    }

    var espera;
    addEventListener("resize", function () { clearTimeout(espera); espera = setTimeout(function () { tintas.forEach(function (t) { var jaEscrita = t.escrita; if (t.medir() && jaEscrita) t.tudo(); }); }, 150); });
  }

  // Menu estreito: fecha ao escolher, com Escape ou ao tocar fora
  var menu = document.querySelector(".nav-curta");
  menu.addEventListener("click", function (e) { if (e.target.closest("a")) menu.open = false; });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && menu.open) { menu.open = false; menu.querySelector("summary").focus(); } });
  document.addEventListener("click", function (e) { if (!menu.contains(e.target)) menu.open = false; });

  try { iniciar(); } catch (erro) { raiz.classList.remove("js"); document.querySelectorAll(".pintada").forEach(function (el) { el.classList.remove("pintada"); }); throw erro; }
})();
