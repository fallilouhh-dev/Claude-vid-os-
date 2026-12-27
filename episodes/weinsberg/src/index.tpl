<!doctype html>
<html lang="en" data-resolution="portrait">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <title>THE WOMEN OF WEINSBERG</title>
    <script src="assets/vendor/gsap.min.js"></script>
    <script type="importmap">
      { "imports": { "three": "./assets/vendor/three/build/three.module.js", "three/addons/": "./assets/vendor/three/addons/" } }
    </script>
    <style>
      @font-face { font-family: "Comic Sans MS"; src: url("assets/fonts/comicbd.ttf"); font-weight: 700; }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1080px; height: 1920px; overflow: hidden; background: #000; }
      #root { position: relative; width: 100%; height: 100%; overflow: hidden; }
      .clip { position: absolute; inset: 0; overflow: hidden; }
      #gl { display: block; width: 1080px; height: 1920px; }
      #diag { position: absolute; inset: 0; width: 1080px; height: 1920px; opacity: 0; }
      /* caption: 1-2 words, Comic Sans Bold white, hard black drop shadow */
      #cap { position: absolute; left: 40px; width: 1000px; top: 1300px; text-align: center; font-family: "Comic Sans MS"; font-weight: 700; font-size: 84px; line-height: 1.1;
        color: #fff; text-shadow: 5px 6px 0 rgba(0,0,0,0.9), 0 0 10px rgba(0,0,0,0.45); white-space: nowrap; }
      #vf { position: absolute; inset: 0; opacity: 0; }
      #vf .c { position: absolute; width: 150px; height: 150px; border: 0 solid #fff; filter: drop-shadow(3px 3px 0 rgba(0,0,0,0.8)); }
      #vf .tl { left: 90px; top: 260px; border-left-width: 12px; border-top-width: 12px; } #vf .tr { right: 90px; top: 260px; border-right-width: 12px; border-top-width: 12px; }
      #vf .bl { left: 90px; bottom: 700px; border-left-width: 12px; border-bottom-width: 12px; } #vf .br { right: 90px; bottom: 700px; border-right-width: 12px; border-bottom-width: 12px; }
      #vf .x { position: absolute; left: 510px; top: 790px; width: 60px; height: 60px; } #vf .x:before, #vf .x:after { content: ""; position: absolute; background: #fff; box-shadow: 3px 3px 0 rgba(0,0,0,0.8); }
      #vf .x:before { left: 27px; top: 0; width: 6px; height: 60px; } #vf .x:after { top: 27px; left: 0; height: 6px; width: 60px; }
      #vf .rec { position: absolute; left: 130px; top: 300px; width: 40px; height: 40px; border-radius: 50%; background: #e3342f; box-shadow: 3px 3px 0 rgba(0,0,0,0.8); }
      #flash { position: absolute; inset: 0; background: #fff; opacity: 0; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="__DUR__" data-width="1080" data-height="1920">
      <div id="world" class="clip" data-start="0" data-duration="__DUR__" data-track-index="0"><canvas id="gl" width="1080" height="1920"></canvas><canvas id="diag" width="1080" height="1920"></canvas></div>
      <div id="ov" class="clip" data-start="0" data-duration="__DUR__" data-track-index="1"><div id="vf"><div class="c tl"></div><div class="c tr"></div><div class="c bl"></div><div class="c br"></div><div class="x"></div><div class="rec"></div></div><div id="flash"></div></div>
      <div id="caps" class="clip" data-start="0" data-duration="__DUR__" data-track-index="2"><div id="cap"></div></div>
      <audio id="mix" src="assets/audio/mix.wav" data-start="0" data-duration="__DUR__" data-track-index="10" data-volume="1"></audio>
    </div>
    <script>
      window.EP = (function () {
        const W = __WORDS__;
        const norm = (s) => s.replace(/[^a-z0-9']/gi, "").toLowerCase();
        function cue(word, n) { n = n || 1; let k = 0; for (const w of W) if (norm(w.w) === word && ++k === n) return w.s; throw new Error("cue " + word + " " + n); }
        return { W, cue, DUR: __DUR__ };
      })();
      window.__hf = window.__hf || {};
      window.__hf.buildReady = window.__hf.buildReady || {};
      window.__hf.buildReady["cm-3d"] = new Promise((r) => (window.__sceneReady = r));
      const tl = gsap.timeline({ paused: true });
      tl.set({}, {}, window.EP.DUR);
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = tl;
    </script>
    <script type="module" src="assets/ep.js"></script>
  </body>
</html>
