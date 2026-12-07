/* Superama — petit moteur d'affichage.
   Il relit le gabarit HTML de l'app (balises sc-if / sc-for et trous {{ … }})
   et le dessine avec Preact à chaque changement d'état. */
(function () {
  'use strict';
  var h = preact.h;

  function lookup(scope, expr) {
    expr = expr.trim();
    if (expr === 'true') return true;
    if (expr === 'false') return false;
    if (expr === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(expr)) return parseFloat(expr);
    var parts = expr.split('.');
    var cur = scope;
    for (var i = 0; i < parts.length; i++) {
      if (cur === null || cur === undefined) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  var HOLE = /\{\{([^}]+)\}\}/g;
  var ONLY_HOLE = /^\s*\{\{([^}]+)\}\}\s*$/;

  function interp(str, scope) {
    var m = str.match(ONLY_HOLE);
    if (m) return lookup(scope, m[1]);
    return str.replace(HOLE, function (_, e) {
      var v = lookup(scope, e);
      return v === undefined || v === null ? '' : String(v);
    });
  }

  // Les noms d'attributs d'évènements arrivent en minuscules (onclick…) : Preact les accepte tels quels.
  // onchange sur un champ texte devient oninput, pour réagir à chaque frappe.
  function mapAttr(tag, name) {
    // style passé tel quel comme attribut (le thème sombre du Coffre se base sur son texte exact)
    if (name === 'style') return 'STYLE';
    if (name === 'onchange' && (tag === 'input' || tag === 'textarea')) return 'oninput';
    if (name === 'readonly') return 'readOnly';
    return name;
  }

  function renderNodes(nodes, scope, out) {
    for (var i = 0; i < nodes.length; i++) renderNode(nodes[i], scope, out);
    return out;
  }

  function renderNode(node, scope, out) {
    if (node.nodeType === 3) {
      var txt = node.nodeValue;
      if (txt.indexOf('{{') >= 0) txt = interp(txt, scope);
      if (txt === undefined || txt === null) return;
      out.push(String(txt));
      return;
    }
    if (node.nodeType !== 1) return;
    var tag = node.localName;
    if (tag === 'sc-if') {
      var cond = interp(node.getAttribute('value') || '', scope);
      if (cond) renderNodes(node.childNodes, scope, out);
      return;
    }
    if (tag === 'sc-for') {
      var list = interp(node.getAttribute('list') || '', scope) || [];
      var as = node.getAttribute('as') || 'item';
      for (var k = 0; k < list.length; k++) {
        var child = Object.create(scope);
        child[as] = list[k];
        renderNodes(node.childNodes, child, out);
      }
      return;
    }
    var props = {};
    var attrs = node.attributes;
    for (var a = 0; a < attrs.length; a++) {
      var n = attrs[a].name;
      if (n.indexOf('hint-') === 0) continue;
      var v = attrs[a].value;
      var val = v.indexOf('{{') >= 0 ? interp(v, scope) : v;
      if (n === 'readonly' && (val === 'true' || val === true)) val = true;
      props[mapAttr(tag, n)] = val;
    }
    var kids = renderNodes(node.childNodes, scope, []);
    out.push(h(tag, props, kids));
  }

  window.mountSuperama = function (Component, templateEl, rootEl) {
    var tpl = templateEl.content;
    var comp = new Component({});
    var scheduled = false;
    function draw() {
      scheduled = false;
      var vals = comp.renderVals();
      preact.render(h('div', { style: 'display: contents' }, renderNodes(tpl.childNodes, vals, [])), rootEl);
      if (typeof comp.componentDidUpdate === 'function') { try { comp.componentDidUpdate(); } catch (e) { console.error(e); } }
    }
    comp.__schedule = function () { if (!scheduled) { scheduled = true; Promise.resolve().then(draw); } };
    draw();
    return comp;
  };

  window.DCLogic = function DCLogic(props) { this.props = props || {}; this.state = {}; };
  window.DCLogic.prototype.setState = function (patch) {
    var next = typeof patch === 'function' ? patch(this.state) : patch;
    this.state = Object.assign({}, this.state, next);
    if (this.__schedule) this.__schedule();
  };
})();
