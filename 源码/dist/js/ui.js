/* 控件绑定与选中材质面板 */
(function (global) {
  'use strict';

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function rgbToHex(rgb) {
    const c = v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0');
    return '#' + c(rgb[0]) + c(rgb[1]) + c(rgb[2]);
  }

  global.initAP3Panel = function (state, resetCamera) {
    const $ = id => document.getElementById(id);

    function selectedObject() {
      return state.objects.find(o => o.id === state.selectedId) || null;
    }

    function bindRange(id, setter, fmt) {
      const el = $(id);
      el.addEventListener('input', () => {
        setter(Number(el.value));
        if (fmt) $(id + '-value').textContent = fmt(Number(el.value));
      });
    }

    const presets = {
      all: [true, true, true], ambient: [true, false, false],
      diffuse: [false, true, false], specular: [false, false, true]
    };
    const components = [
      ["ambient-toggle", "useAmbient"], ["diffuse-toggle", "useDiffuse"], ["specular-toggle", "useSpecular"]
    ];
    const buttons = [...document.querySelectorAll("[data-preset]")];
    function syncLighting() {
      components.forEach(([id, key]) => { $(id).checked = state[key]; });
      buttons.forEach(button => {
        const values = presets[button.dataset.preset];
        button.setAttribute("aria-pressed", components.every(([, key], i) => state[key] === values[i]));
      });
      $("view-model").textContent = state.useBlinn ? "Blinn–Phong" : "Phong";
    }

    function initPanel() {
      syncLighting();
      $('blinn-toggle').checked = state.useBlinn;
      $('compare-toggle').checked = state.compare;
      $('stage').classList.toggle('compare', state.compare);

      components.forEach(([id, key]) => $(id).addEventListener("change", e => {
        state[key] = e.target.checked;
        syncLighting();
      }));
      buttons.forEach(button => button.addEventListener("click", () => {
        const values = presets[button.dataset.preset];
        components.forEach(([, key], i) => { state[key] = values[i]; });
        syncLighting();
      }));
      $("blinn-toggle").addEventListener("change", e => {
        state.useBlinn = e.target.checked;
        syncLighting();
      });
      const select = $("object-select");
      state.objects.forEach(o => select.add(new Option(o.name, o.id)));
      select.addEventListener("change", () => {
        state.selectedId = Number(select.value) || null;
        refreshPanel();
      });

      $('compare-toggle').addEventListener('change', e => {
        state.compare = e.target.checked;
        $('stage').classList.toggle('compare', state.compare);
      });

      $('ambient-intensity').value = state.ambientIntensity;
      $('ambient-intensity-value').textContent = state.ambientIntensity.toFixed(2);
      bindRange('ambient-intensity', v => { state.ambientIntensity = v; }, v => v.toFixed(2));

      $('dir-intensity').value = state.dirIntensity;
      $('dir-intensity-value').textContent = state.dirIntensity.toFixed(2);
      bindRange('dir-intensity', v => { state.dirIntensity = v; }, v => v.toFixed(2));

      $('point-intensity').value = state.pointIntensity;
      $('point-intensity-value').textContent = state.pointIntensity.toFixed(2);
      bindRange('point-intensity', v => { state.pointIntensity = v; }, v => v.toFixed(2));

      $('shadow-enable').checked = state.shadow.enabled;
      $('shadow-enable').addEventListener('change', e => { state.shadow.enabled = e.target.checked; });

      $('shadow-bias').value = state.shadow.bias;
      $('shadow-bias-value').textContent = state.shadow.bias.toFixed(4);
      bindRange('shadow-bias', v => { state.shadow.bias = v; }, v => v.toFixed(4));

      $('shadow-size').value = state.shadow.orthoSize;
      $('shadow-size-value').textContent = state.shadow.orthoSize.toFixed(1);
      bindRange('shadow-size', v => { state.shadow.orthoSize = v; }, v => v.toFixed(1));

      $('shadow-near').value = state.shadow.near;
      $('shadow-near-value').textContent = state.shadow.near.toFixed(1);
      bindRange('shadow-near', v => { state.shadow.near = v; }, v => v.toFixed(1));

      $('shadow-far').value = state.shadow.far;
      $('shadow-far-value').textContent = state.shadow.far.toFixed(1);
      bindRange('shadow-far', v => { state.shadow.far = v; }, v => v.toFixed(1));

      $('reset-camera').addEventListener('click', resetCamera);

      $('mat-ambient').addEventListener('input', e => {
        const o = selectedObject(); if (o) o.material.ambient = hexToRgb(e.target.value);
      });
      $('mat-diffuse').addEventListener('input', e => {
        const o = selectedObject(); if (o) o.material.diffuse = hexToRgb(e.target.value);
      });
      $('mat-specular').addEventListener('input', e => {
        const o = selectedObject(); if (o) o.material.specular = hexToRgb(e.target.value);
      });
      bindRange('mat-specular-strength', value => {
        const o = selectedObject();
        if (o) o.material.specularStrength = value;
      }, value => value.toFixed(2));
      $('mat-shininess').addEventListener('input', e => {
        const o = selectedObject();
        if (o) {
          o.material.shininess = Number(e.target.value);
          $('mat-shininess-value').textContent = e.target.value;
        }
      });
      $('mat-reflectivity').addEventListener('input', e => {
        const o = selectedObject();
        if (o) {
          o.material.reflectivity = Number(e.target.value);
          $('mat-reflectivity-value').textContent = Number(e.target.value).toFixed(2);
        }
      });
      $('mat-alpha').addEventListener('input', e => {
        const o = selectedObject();
        if (o) {
          o.material.alpha = Number(e.target.value);
          $('mat-alpha-value').textContent = Number(e.target.value).toFixed(2);
        }
      });
    }

    function refreshPanel() {
      const o = selectedObject();
      const box = $('material-panel');
      $("object-select").value = o ? o.id : "";
      $("material-controls").disabled = !o;
      $("stage-selection").hidden = !o;
      $("stage-selection").textContent = o ? o.name : "";
      if (!o) {
        box.classList.add('disabled');
        $('selected-name').textContent = '未选中（点击场景中的物体）';
        return;
      }
      box.classList.remove('disabled');
      $('selected-name').textContent = o.name;
      $('mat-ambient').value = rgbToHex(o.material.ambient);
      $('mat-diffuse').value = rgbToHex(o.material.diffuse);
      $('mat-specular').value = rgbToHex(o.material.specular);
      $('mat-specular-strength').value = o.material.specularStrength;
      $('mat-specular-strength-value').textContent = o.material.specularStrength.toFixed(2);
      $('mat-shininess').value = o.material.shininess;
      $('mat-shininess-value').textContent = o.material.shininess;
      $('mat-reflectivity').value = o.material.reflectivity;
      $('mat-reflectivity-value').textContent = o.material.reflectivity.toFixed(2);
      $('mat-alpha').value = o.material.alpha;
      $('mat-alpha-value').textContent = o.material.alpha.toFixed(2);
      $('mat-reflectivity-row').style.display = o.material.reflectivity > 0 || o.geometry === 'sphere' ? '' : 'none';
      $('mat-alpha-row').style.display = o.castShadow === false ? '' : 'none';
    }
    initPanel();
    refreshPanel();
    return refreshPanel;
  };
})(window);
