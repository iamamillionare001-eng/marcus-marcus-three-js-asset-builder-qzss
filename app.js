// Complete browser JavaScript
(() => {
  // ----- Utility Helpers ----------------------------------------------------
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  // Safe guard for optional elements
  const safeOn = (el, type, handler) => {
    if (el) el.addEventListener(type, handler);
  };

  // Simple logger that appends to the log panel
  const logger = (() => {
    const panel = $('#logPanel');
    const output = $('#logOutput');
    const show = () => panel && panel.classList.remove('hidden');
    const hide = () => panel && panel.classList.add('hidden');
    const clear = () => output && (output.textContent = '');
    const log = (msg, type = 'info') => {
      if (!output) return;
      const line = document.createElement('div');
      line.textContent = `[${type.toUpperCase()}] ${msg}`;
      output.appendChild(line);
      show();
    };
    return { log, clear, hide };
  })();

  // ----- Grain Texture Helper (injected by builder if needed) ---------------
  // This function mirrors the one added by heavy‑builder.mjs
  function __marcusCreateGrainTexture(size = 128, alpha = 28) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const v = Math.random() * 255;
      data[i] = data[i + 1] = data[i + 2] = v;
      data[i + 3] = alpha;
    }
    ctx.putImageData(imgData, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    return tex;
  }

  // ----- Three.js Scene Setup ------------------------------------------------
  let scene, camera, renderer, controls;
  const initThree = () => {
    if (typeof THREE === 'undefined') {
      logger.log('Three.js not loaded', 'error');
      return;
    }

    const container = $('#scene');
    if (!container) return;

    // Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a2e); // twilight indigo
    scene.fog = new THREE.FogExp2(0x1a1a2e, 0.015);

    // Camera
    const aspect = window.innerWidth / window.innerHeight;
    camera = new THREE.PerspectiveCamera(55, aspect, 0.1, 200);
    camera.position.set(0, 2, 6);

    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Lights – 3‑point key/fill/rim + hemisphere
    const keyLight = new THREE.DirectionalLight(0xffeedd, 1.2);
    keyLight.position.set(5, 8, 5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x99ccff, 0.4);
    rimLight.position.set(-5, 4, -5);
    scene.add(rimLight);

    const fillLight = new THREE.HemisphereLight(0x444466, 0x222244, 0.6);
    scene.add(fillLight);

    const accent = new THREE.PointLight(0xffaa33, 0.5, 10);
    accent.position.set(0, 3, 0);
    scene.add(accent);

    // Ground plane to receive shadows
    const groundGeo = new THREE.PlaneGeometry(30, 30);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x111122, roughness: 0.9 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Simple geometry to showcase materials
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const boxMat = new THREE.MeshStandardMaterial({
      color: 0x8a2be2,
      metalness: 0.2,
      roughness: 0.6,
      // inject grain texture if builder added it
      map: typeof __marcusCreateGrainTexture === 'function' ? __marcusCreateGrainTexture(256, 30) : null
    });
    const box = new THREE.Mesh(boxGeo, boxMat);
    box.castShadow = true;
    box.position.y = 0.5;
    scene.add(box);

    // Animation loop
    const animate = () => {
      requestAnimationFrame(animate);
      box.rotation.x += 0.003;
      box.rotation.y += 0.004;
      renderer.render(scene, camera);
    };
    animate();

    // Resize handling
    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
  };

  // ----- File Upload & Parsing ------------------------------------------------
  const fileInput = $('#fileInput');
  let uploadedFiles = []; // {name, content}

  const readFiles = (files) => {
    const promises = Array.from(files).map(file => {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve({ name: file.name, content: reader.result });
        reader.readAsText(file);
      });
    });
    return Promise.all(promises);
  };

  const handleUpload = async (e) => {
    const files = e.target.files || e.dataTransfer.files;
    if (!files.length) return;
    logger.clear();
    logger.log('Reading uploaded files...');
    uploadedFiles = await readFiles(files);
    logger.log(`Loaded ${uploadedFiles.length} file(s).`);
    // Auto‑run audit after upload for convenience
    runAudit();
  };

  safeOn($('#uploadBtn'), 'click', () => fileInput && fileInput.click());
  safeOn(fileInput, 'change', handleUpload);
  // Drag‑and‑drop support
  document.body.addEventListener('dragover', (e) => e.preventDefault());
  document.body.addEventListener('drop', (e) => {
    e.preventDefault();
    handleUpload(e);
  });

  // ----- Audit Logic ---------------------------------------------------------
  const runAudit = () => {
    if (!uploadedFiles.length) {
      logger.log('No scripts uploaded to audit.', 'warn');
      return;
    }
    logger.clear();
    logger.log('Starting audit...');

    uploadedFiles.forEach(({ name, content }) => {
      logger.log(`Auditing ${name}...`);
      // 1. Syntax check using Function constructor (lightweight)
      try {
        // eslint-disable-next-line no-new-func
        new Function(content);
        logger.log('Syntax OK.');
      } catch (err) {
        logger.log(`Syntax error: ${err.message}`, 'error');
        return;
      }

      // 2. Scan for CanvasTexture/DataTexture usage
      const hasTexture = /\b(?:THREE\.)?(?:CanvasTexture|DataTexture)\b/.test(content);
      if (hasTexture) {
        logger.log('Procedural texture usage detected.');
      } else {
        logger.log('No procedural texture found – will inject grain helper if needed.', 'warn');
      }

      // 3. Simple TypeScript‑like check: look for "any" or "unknown" as a hint
      if (/\b(any|unknown)\b/.test(content)) {
        logger.log('Potential TypeScript any/unknown usage detected.', 'warn');
      }

      // 4. Report warnings about missing grain texture for MeshStandardMaterial
      const usesStandard = /\bMesh(Standard|Phong)Material\b/.test(content);
      if (usesStandard && !hasTexture) {
        logger.log('Material without procedural texture – consider grain injection.', 'warn');
      }
    });

    logger.log('Audit completed.');
  };

  safeOn($('#runAuditBtn'), 'click', runAudit);

  // ----- Bundle Export --------------------------------------------------------
  const downloadBundle = () => {
    if (!uploadedFiles.length) {
      logger.log('Nothing to export – upload scripts first.', 'warn');
      return;
    }

    // Build minimal HTML that includes the three.js CDN and our app.js
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>MARCUS Export</title>
<link rel="stylesheet" href="style.css">
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<script src="app.js" defer></script>
</head>
<body>
<div id="scene"></div>
</body>
</html>`;

    // Combine CSS (assume style.css is reachable via fetch)
    const fetchCSS = fetch('style.css').then(r => r.text()).catch(() => '');

    Promise.all([fetchCSS]).then(([css]) => {
      const files = {
        'index.html': html,
        'style.css': css,
        'app.js': document.querySelector('script[src="app.js"]').textContent || '',
      };
      // Add uploaded scripts as separate files
      uploadedFiles.forEach(f => {
        files[f.name] = f.content;
      });

      // Create zip using JSZip (load from CDN if not present)
      const loadJSZip = () => {
        if (window.JSZip) return Promise.resolve();
        return new Promise((res, rej) => {
          const script = document.createElement('script');
          script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
          script.onload = () => res();
          script.onerror = () => rej(new Error('Failed to load JSZip'));
          document.head.appendChild(script);
        });
      };

      loadJSZip().then(() => {
        const zip = new JSZip();
        Object.entries(files).forEach(([path, content]) => zip.file(path, content));
        zip.generateAsync({ type: 'blob' }).then(blob => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'marcus_bundle.zip';
          a.click();
          URL.revokeObjectURL(url);
          logger.log('Bundle downloaded.');
        });
      }).catch(err => logger.log(err.message, 'error'));
    });
  };

  safeOn($('#downloadBtn'), 'click', downloadBundle);

  // ----- Keyboard Shortcuts ---------------------------------------------------
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && !e.shiftKey && !e.altKey) {
      switch (e.key.toLowerCase()) {
        case 'u':
          e.preventDefault();
          $('#uploadBtn') && $('#uploadBtn').click();
          break;
        case 'r':
          e.preventDefault();
          $('#runAuditBtn') && $('#runAuditBtn').click();
          break;
        case 's':
          e.preventDefault();
          $('#downloadBtn') && $('#downloadBtn').click();
          break;
      }
    }
  });

  // ----- Initialize -----------------------------------------------------------
  initThree();
})();