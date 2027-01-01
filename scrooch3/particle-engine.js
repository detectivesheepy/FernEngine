(function () {
  let attachedVM = null;
  let preloadPathsPromise = null;
  const loadingURLs = new Set();
  const preloadedExtensionIDs = new Set();

  function createCircleIcon(color) {
    const safeColor = /^#[0-9a-f]{6}$/i.test(color) ? color : '#4c97ff';
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36">'
      + `<circle cx="18" cy="18" r="18" fill="${safeColor}"/></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }

  function applyPreloadedExtensionIcons(vm) {
    const blockInfo = Array.isArray(vm.runtime._blockInfo) ? vm.runtime._blockInfo : [];

    for (const extensionID of preloadedExtensionIDs) {
      const category = blockInfo.find(info => info && info.id === extensionID);
      if (!category) continue;

      const icon = createCircleIcon(category.color1);
      category.menuIconURI = icon;
      delete category.blockIconURI;
      for (const block of category.blocks || []) {
        delete block.blockIconURI;
        if (block.info) delete block.info.blockIconURI;
      }

      const menuItem = Array.from(document.querySelectorAll('.scratchCategoryMenuItem'))
        .find(item => item.className.includes(`scratchCategoryId-${extensionID}`));
      const iconElement = menuItem && menuItem.querySelector('.scratchCategoryItemIcon');
      if (iconElement) {
        iconElement.style.backgroundImage = `url("${icon}")`;
        iconElement.style.backgroundSize = 'contain';
        iconElement.style.backgroundPosition = 'center';
        iconElement.style.backgroundRepeat = 'no-repeat';
      }
    }

    if (typeof vm.runtime.resetAllCaches === 'function') {
      vm.runtime.resetAllCaches();
    }
  }

  function getCollectionFirst(collection) {
    if (!collection) return null;
    if (typeof collection.values === 'function') {
      return collection.values().next().value || null;
    }
    for (const key of Reflect.ownKeys(collection)) {
      const value = collection[key];
      if (value && typeof value === 'object') return value;
    }
    return null;
  }

  function createTWGL(gl) {
    const twgl = {
      createTexture(context, options) {
        const texture = context.createTexture();
        context.bindTexture(context.TEXTURE_2D, texture);
        context.pixelStorei(context.UNPACK_FLIP_Y_WEBGL, !!options.flipY);
        context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MIN_FILTER, options.min || context.LINEAR);
        context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MAG_FILTER, options.mag || context.LINEAR);
        context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_S, options.wrap || context.CLAMP_TO_EDGE);
        context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_T, options.wrap || context.CLAMP_TO_EDGE);
        if (options.src) {
          context.texImage2D(context.TEXTURE_2D, 0, context.RGBA, context.RGBA, context.UNSIGNED_BYTE, options.src);
        } else {
          context.texImage2D(context.TEXTURE_2D, 0, context.RGBA, options.width || 1, options.height || 1, 0, context.RGBA, context.UNSIGNED_BYTE, null);
        }
        context.bindTexture(context.TEXTURE_2D, null);
        return texture;
      },
      createFramebufferInfo(context, attachments, width, height) {
        const framebuffer = context.createFramebuffer();
        context.bindFramebuffer(context.FRAMEBUFFER, framebuffer);
        const attachment = attachments[0];
        context.framebufferTexture2D(context.FRAMEBUFFER, context.COLOR_ATTACHMENT0, context.TEXTURE_2D, attachment.attachment, 0);
        context.bindFramebuffer(context.FRAMEBUFFER, null);
        return {framebuffer, attachments, width, height};
      },
      createProgramInfo(context, shaders) {
        const types = [context.VERTEX_SHADER, context.FRAGMENT_SHADER];
        const compiled = [];
        for (let i = 0; i < 2; i++) {
          const shader = context.createShader(types[i]);
          context.shaderSource(shader, shaders[i]);
          context.compileShader(shader);
          if (!context.getShaderParameter(shader, context.COMPILE_STATUS)) {
            throw new Error(context.getShaderInfoLog(shader) || 'Particle shader compilation failed');
          }
          compiled.push(shader);
        }
        const program = context.createProgram();
        compiled.forEach(shader => context.attachShader(program, shader));
        context.linkProgram(program);
        if (!context.getProgramParameter(program, context.LINK_STATUS)) {
          throw new Error(context.getProgramInfoLog(program) || 'Particle shader link failed');
        }
        compiled.forEach(shader => context.deleteShader(shader));
        return {program};
      },
      createBufferInfoFromArrays(context, arrays) {
        const attributes = {};
        for (const name of Object.keys(arrays)) {
          const buffer = context.createBuffer();
          context.bindBuffer(context.ARRAY_BUFFER, buffer);
          context.bufferData(context.ARRAY_BUFFER, new Float32Array(arrays[name].data), context.STATIC_DRAW);
          attributes[name] = {buffer, numComponents: arrays[name].numComponents};
        }
        context.bindBuffer(context.ARRAY_BUFFER, null);
        return {attributes, numElements: arrays[Object.keys(arrays)[0]].data.length / arrays[Object.keys(arrays)[0]].numComponents};
      },
      bindFramebufferInfo(context, framebufferInfo) {
        context.bindFramebuffer(context.FRAMEBUFFER, framebufferInfo ? framebufferInfo.framebuffer : null);
      },
      setBuffersAndAttributes(context, programInfo, bufferInfo) {
        for (const name of Object.keys(bufferInfo.attributes)) {
          const location = context.getAttribLocation(programInfo.program, name);
          if (location < 0) continue;
          const attribute = bufferInfo.attributes[name];
          context.bindBuffer(context.ARRAY_BUFFER, attribute.buffer);
          context.enableVertexAttribArray(location);
          context.vertexAttribPointer(location, attribute.numComponents, context.FLOAT, false, 0, 0);
        }
      },
      setUniforms(programInfo, uniforms) {
        for (const name of Object.keys(uniforms)) {
          const location = gl.getUniformLocation(programInfo.program, name);
          if (location === null) continue;
          const value = uniforms[name];
          if (typeof value === 'number') gl.uniform1f(location, value);
          else if (value instanceof Float32Array || Array.isArray(value)) {
            if (value.length === 4) gl.uniform4fv(location, value);
            else if (value.length === 3) gl.uniform3fv(location, value);
            else if (value.length === 2) gl.uniform2fv(location, value);
            else if (value.length === 16) gl.uniformMatrix4fv(location, false, value);
          } else if (value && typeof value === 'object' && value.texture) {
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, value.texture);
            gl.uniform1i(location, 0);
          } else if (value && typeof value.updateComplete === 'number') {
            gl.uniform1i(location, value.updateComplete);
          } else if (value && typeof value === 'object' && value.constructor && value.constructor.name === 'WebGLTexture') {
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, value);
            gl.uniform1i(location, 0);
          }
        }
      },
      drawBufferInfo(context, bufferInfo) {
        context.drawArrays(context.TRIANGLES, 0, bufferInfo.numElements);
      },
      m4: {
        ortho(left, right, bottom, top, near, far) {
          return new Float32Array([
            2 / (right - left), 0, 0, 0,
            0, 2 / (top - bottom), 0, 0,
            0, 0, -2 / (far - near), 0,
            -(right + left) / (right - left), -(top + bottom) / (top - bottom), -(far + near) / (far - near), 1
          ]);
        },
        translate(matrix, vector) {
          const result = new Float32Array(matrix);
          result[12] += vector[0];
          result[13] += vector[1];
          result[14] += vector[2] || 0;
          return result;
        },
        rotateZ(matrix, angle) {
          const c = Math.cos(angle);
          const s = Math.sin(angle);
          const result = new Float32Array(matrix);
          result[0] = c;
          result[1] = s;
          result[4] = -s;
          result[5] = c;
          return result;
        },
        scale(matrix, vector) {
          const result = new Float32Array(matrix);
          result[0] *= vector[0];
          result[5] *= vector[1];
          result[10] *= vector[2] || 1;
          return result;
        }
      }
    };
    return twgl;
  }

  function ensureParticleCompatibility(vm) {
    const render = vm.renderer;
    if (render.exports) return;

    const drawable = getCollectionFirst(render._allDrawables);
    const skin = getCollectionFirst(render._allSkins);
    if (!drawable || !skin) return;

    const Drawable = drawable.constructor;
    const Skin = Object.getPrototypeOf(skin.constructor.prototype).constructor;
    render.exports = {Drawable, Skin, twgl: createTWGL(render.gl)};
  }

  function getPreloadPaths() {
    if (preloadPathsPromise) return preloadPathsPromise;
    const configURL = new URL('scrooch3/preload.json', document.baseURI);
    preloadPathsPromise = fetch(configURL, {cache: 'no-store'})
      .then(response => {
        if (!response.ok) throw new Error(`Could not load ${configURL.href}: ${response.status}`);
        return response.json();
      })
      .then(paths => {
        if (!Array.isArray(paths)) throw new Error('preload.json must contain a JSON array of extension paths');
        return paths
          .filter(path => typeof path === 'string')
          .map(path => path.trim())
          .filter(Boolean);
      })
      .catch(error => {
        console.error('[FernEngine] Could not read scrooch3/preload.json.', error);
        return [];
      });
    return preloadPathsPromise;
  }

  async function loadPreloadedExtensions(vm) {
    const manager = vm.extensionManager;
    const paths = await getPreloadPaths();
    const loadedURLs = new Set(
      typeof manager.getExtensionURLs === 'function'
        ? Object.values(manager.getExtensionURLs())
        : []
    );

    for (const path of paths) {
      let extensionURL;
      try {
        extensionURL = new URL(path, document.baseURI).href;
      } catch (error) {
        console.error(`[FernEngine] Invalid preload extension path: ${path}`, error);
        continue;
      }

      const extensionURLs = typeof manager.getExtensionURLs === 'function'
        ? manager.getExtensionURLs()
        : {};
      for (const [extensionID, loadedURL] of Object.entries(extensionURLs)) {
        if (loadedURL === extensionURL) preloadedExtensionIDs.add(extensionID);
      }

      if (loadedURLs.has(extensionURL) || loadingURLs.has(extensionURL)) continue;

      if (/particle-engine\.js$/i.test(path)) {
        ensureParticleCompatibility(vm);
      }

      if (/Sprite-Panel\.js$/i.test(path) && manager._loadedExtensions?.has('SPspritePanel')) {
        const runtime = vm.runtime;
        const category = Array.isArray(runtime._blockInfo)
          ? runtime._blockInfo.find(info => info && info.id === 'SPspritePanel')
          : null;
        if (category) {
          for (const block of category.blocks || []) {
            const opcode = block?.opcode ? `SPspritePanel_${block.opcode}` : null;
            if (opcode) {
              delete runtime._primitives[opcode];
              delete runtime._hats[opcode];
            }
          }
          const categoryIndex = runtime._blockInfo.indexOf(category);
          if (categoryIndex !== -1) runtime._blockInfo.splice(categoryIndex, 1);
        }
        manager._loadedExtensions.delete('SPspritePanel');
        document.querySelector('.scratchCategoryId-SPspritePanel')?.remove();
        preloadedExtensionIDs.delete('SPspritePanel');
        loadedURLs.delete(extensionURL);
        vm.emitWorkspaceUpdate();
      }

      loadingURLs.add(extensionURL);
      try {
        const loadedBefore = new Set(manager._loadedExtensions.keys());
        await manager.loadExtensionURL(extensionURL, true);
        for (const extensionID of manager._loadedExtensions.keys()) {
          if (!loadedBefore.has(extensionID)) {
            preloadedExtensionIDs.add(extensionID);
          }
        }
      } catch (error) {
        console.error(`[FernEngine] Could not preload extension: ${path}`, error);
      } finally {
        loadingURLs.delete(extensionURL);
      }
    }

    applyPreloadedExtensionIcons(vm);
    window.setTimeout(() => {
      const blockInfo = Array.isArray(vm.runtime._blockInfo) ? vm.runtime._blockInfo : [];
      const normalized = blockInfo.every(info => info && info.customFieldTypes);
      if (!normalized) return;
      vm.runtime.emit('TOOLBOX_EXTENSIONS_NEED_UPDATE');
    }, 100);
  }

  function attachToVM() {
    const vm = window.vm || (window.Scratch && window.Scratch.vm);
    if (!vm || !vm.runtime || vm === attachedVM) return;

    attachedVM = vm;
    vm.runtime.on('BLOCKSINFO_UPDATE', () => {
      applyPreloadedExtensionIcons(vm);
    });
    vm.runtime.on('PROJECT_LOADED', () => {
      loadPreloadedExtensions(vm).catch(error => {
        console.error('[FernEngine] Extension preload failed.', error);
      });
    });

    if (vm.editingTarget) {
      loadPreloadedExtensions(vm).catch(error => {
        console.error('[FernEngine] Extension preload failed.', error);
      });
    }
  }

  const iconObserver = new MutationObserver(() => {
    if (attachedVM) applyPreloadedExtensionIcons(attachedVM);
  });
  iconObserver.observe(document.documentElement, {childList: true, subtree: true});

  const vmObserver = new MutationObserver(attachToVM);
  vmObserver.observe(document.documentElement, {childList: true, subtree: true});
  window.addEventListener('load', attachToVM, {once: true});
  attachToVM();
})();
