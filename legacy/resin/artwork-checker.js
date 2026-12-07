/* =========================
   RESIN ARTWORK CHECKER
   Local, preview-only framing tool for custom logos and images.
   The print area is a 12 x 12 mm square and UV DTF prints edge to edge,
   so there is no safe zone. Drag / scroll / buttons move and zoom the
   image inside that square. Nothing is uploaded.
========================= */

(function(){
  "use strict";

  var PRINT_MM = 12;
  var MIN_ZOOM = 1;
  var MAX_ZOOM = 5;
  var ZOOM_STEP = 1.2;
  var MOVE_STEP = 0.06; // fraction of the preview per arrow-key press

  var section = document.getElementById("resinArtworkSection");
  var fileInput = document.getElementById("resinArtworkFile");
  var pasteBtn = document.getElementById("resinArtworkPaste");
  var uploadLabel = document.querySelector(".resin-artwork-upload");
  var preview = document.getElementById("resinArtworkPreview");
  var image = document.getElementById("resinArtworkImage");
  var empty = document.getElementById("resinArtworkEmpty");
  var controls = document.getElementById("resinArtworkControls");
  var zoomLabel = document.getElementById("resinArtworkZoomLabel");
  var metrics = document.getElementById("resinArtworkMetrics");
  var dimensionsEl = document.getElementById("resinArtworkDimensions");
  var ppiEl = document.getElementById("resinArtworkPpi");
  var visibleEl = document.getElementById("resinArtworkCrop");
  var resultCard = document.getElementById("resinArtworkResultCard");
  var resultEl = document.getElementById("resinArtworkResult");
  var resultNoteEl = document.getElementById("resinArtworkResultNote");

  if(!fileInput || !preview || !image) return;

  var objectUrl = null;
  var zoom = 1;
  var offsetX = 0, offsetY = 0;
  var baseW = 0, baseH = 0;
  var viewW = 0, viewH = 0;
  var drag = null;

  function showMessage(text, type){
    var old = document.querySelector(".resin-artwork-msg");
    if(old) old.remove();

    var msg = document.createElement("div");
    msg.className = "resin-artwork-msg";
    msg.textContent = text;
    msg.dataset.type = type || "info";

    if(pasteBtn && pasteBtn.parentNode){
      pasteBtn.parentNode.insertBefore(msg, pasteBtn.nextSibling);
    }

    if(type !== "loading"){
      setTimeout(function(){
        if(msg.parentNode) msg.remove();
      }, 4000);
    }
  }

  function setResult(level, title, note){
    if(!resultCard) return;
    resultCard.classList.remove(
      "resin-artwork-good",
      "resin-artwork-warn",
      "resin-artwork-low"
    );
    resultCard.classList.add("resin-artwork-" + level);
    if(resultEl) resultEl.textContent = title;
    if(resultNoteEl) resultNoteEl.textContent = note;
  }

  function clampOffsets(){
    // The image must always cover the square — never reveal empty edges.
    var minX = viewW - baseW * zoom;
    var minY = viewH - baseH * zoom;
    offsetX = Math.min(0, Math.max(minX, offsetX));
    offsetY = Math.min(0, Math.max(minY, offsetY));
  }

  function updateMetrics(){
    if(!image.naturalWidth || !image.naturalHeight) return;

    var ratio = image.naturalWidth / image.naturalHeight;
    var baseVisible = Math.min(ratio, 1 / ratio);
    var visible = Math.max(0, Math.min(1, baseVisible / (zoom * zoom)));
    var ppi = Math.min(image.naturalWidth, image.naturalHeight)
      / (PRINT_MM / 25.4) / zoom;

    if(dimensionsEl) dimensionsEl.textContent = image.naturalWidth + " × " + image.naturalHeight + " px";
    if(ppiEl) ppiEl.textContent = Math.round(ppi) + " PPI";
    if(visibleEl) visibleEl.textContent = Math.round(visible * 100) + "% visible";
    if(metrics) metrics.hidden = false;

    var crop = 1 - visible;
    if(ppi >= 150 && crop <= 0.05){
      setResult("good", "Looks strong", "Plenty of detail with almost none of your image cropped away.");
    }else if(ppi >= 100 && crop <= 0.15){
      setResult("good", "Good for planning", "The framing should work well; still inspect important details.");
    }else if(ppi >= 80 && crop <= 0.25){
      setResult("warn", "Inspect carefully", "Fine lines and text deserve a close look in the preview.");
    }else{
      setResult("low", "Needs attention", "Zoom out or use a square/larger image to keep more of your design.");
    }
  }

  function renderImage(){
    clampOffsets();
    image.style.transform =
      "translate(" + offsetX + "px," + offsetY + "px) scale(" + zoom + ")";
    if(zoomLabel) zoomLabel.textContent = Math.round(zoom * 100) + "%";
    updateMetrics();
  }

  function measure(){
    viewW = preview.clientWidth;
    viewH = preview.clientHeight;
    if(!image.naturalWidth || !viewW || !viewH) return;

    // Cover the square at zoom 1; the shortest image edge fills the print.
    var scale = Math.max(viewW / image.naturalWidth, viewH / image.naturalHeight);
    baseW = image.naturalWidth * scale;
    baseH = image.naturalHeight * scale;
    image.style.width = baseW + "px";
    image.style.height = baseH + "px";
  }

  function centerImage(){
    offsetX = (viewW - baseW * zoom) / 2;
    offsetY = (viewH - baseH * zoom) / 2;
    renderImage();
  }

  function setZoom(next, anchorX, anchorY){
    var z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next));
    if(z === zoom) return;

    // Keep the point under the cursor (or the centre) in place while zooming.
    var ax = anchorX == null ? viewW / 2 : anchorX;
    var ay = anchorY == null ? viewH / 2 : anchorY;
    var ix = (ax - offsetX) / zoom;
    var iy = (ay - offsetY) / zoom;

    zoom = z;
    offsetX = ax - ix * zoom;
    offsetY = ay - iy * zoom;
    renderImage();
  }

  function moveBy(dx, dy){
    offsetX += dx;
    offsetY += dy;
    renderImage();
  }

  function resetPreview(){
    zoom = 1;
    offsetX = 0;
    offsetY = 0;
    baseW = 0;
    baseH = 0;
    image.hidden = true;
    image.removeAttribute("src");
    image.style.transform = "";
    if(empty) empty.hidden = false;
    if(preview) preview.classList.remove("has-artwork", "is-dragging");
    if(controls) controls.hidden = true;
    if(metrics) metrics.hidden = true;
  }

  function checkImage(){
    if(!image.naturalWidth || !image.naturalHeight) return;
    zoom = 1;
    measure();
    centerImage();
    if(controls) controls.hidden = false;
  }

  function loadFile(file){
    if(!file) return false;

    if(!/^image\/(jpeg|png|webp)$/.test(file.type || "")){
      showMessage("Please use JPG, PNG or WebP images only", "error");
      return false;
    }

    if(objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(file);
    showMessage("Loading image...", "loading");

    image.onload = function(){
      image.hidden = false;
      if(empty) empty.hidden = true;
      if(preview) preview.classList.add("has-artwork");
      checkImage();
      showMessage("Loaded — drag, scroll or use the controls to frame your print", "success");
    };

    image.onerror = function(){
      resetPreview();
      showMessage("Could not read that image. Try another file.", "error");
      if(objectUrl){
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }
    };

    image.src = objectUrl;
    return true;
  }

  fileInput.addEventListener("change", function(){
    if(this.files && this.files[0]) loadFile(this.files[0]);
    this.value = "";
  });

  if(pasteBtn){
    pasteBtn.addEventListener("click", function(){
      if(!navigator.clipboard || !navigator.clipboard.read){
        showMessage("Press Ctrl+V / Cmd+V to paste your image", "info");
        return;
      }

      showMessage("Checking clipboard...", "loading");
      navigator.clipboard.read().then(function(items){
        var found = false;
        for(var i = 0; i < items.length && !found; i++){
          var types = items[i].types || [];
          for(var j = 0; j < types.length; j++){
            if(types[j].indexOf("image/") === 0){
              items[i].getType(types[j]).then(function(blob){
                if(!blob) return;
                var ext = blob.type === "image/jpeg"
                  ? "jpg"
                  : blob.type === "image/webp" ? "webp" : "png";
                loadFile(new File([blob], "clipboard." + ext, { type: blob.type }));
              }).catch(function(){
                showMessage("Could not read that clipboard image", "error");
              });
              found = true;
              break;
            }
          }
        }
        if(!found){
          showMessage("No image in the clipboard. Copy an image first.", "error");
        }
      }).catch(function(){
        showMessage("Clipboard access denied. Try Ctrl+V / Cmd+V instead.", "error");
      });
    });
  }

  // Global paste only matters when the checker is on screen (custom collection).
  document.addEventListener("paste", function(e){
    if(section && section.hidden) return;
    var items = e.clipboardData && e.clipboardData.items;
    if(!items) return;

    for(var i = 0; i < items.length; i++){
      var item = items[i];
      if(item.kind === "file" && (item.type || "").indexOf("image/") === 0){
        var file = item.getAsFile();
        if(file){
          loadFile(file);
          e.preventDefault();
          return;
        }
      }
    }
  });

  if(uploadLabel){
    uploadLabel.addEventListener("dragover", function(e){
      e.preventDefault();
      e.stopPropagation();
      this.classList.add("is-dragging");
    });

    uploadLabel.addEventListener("dragleave", function(e){
      e.preventDefault();
      e.stopPropagation();
      this.classList.remove("is-dragging");
    });

    uploadLabel.addEventListener("drop", function(e){
      e.preventDefault();
      e.stopPropagation();
      this.classList.remove("is-dragging");
      var files = e.dataTransfer && e.dataTransfer.files;
      if(files && files[0]) loadFile(files[0]);
    });
  }

  /* ---------- framing: drag, scroll, buttons ---------- */

  preview.addEventListener("pointerdown", function(e){
    if(image.hidden) return;
    if(e.pointerType === "mouse" && e.button !== 0) return;
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      ox: offsetX,
      oy: offsetY
    };
    try{ preview.setPointerCapture(e.pointerId); }catch(err){}
    preview.classList.add("is-dragging");
    e.preventDefault();
  });

  preview.addEventListener("pointermove", function(e){
    if(!drag || e.pointerId !== drag.id) return;
    offsetX = drag.ox + (e.clientX - drag.x);
    offsetY = drag.oy + (e.clientY - drag.y);
    renderImage();
  });

  function endDrag(e){
    if(!drag || (e && e.pointerId !== drag.id)) return;
    try{ preview.releasePointerCapture(drag.id); }catch(err){}
    drag = null;
    preview.classList.remove("is-dragging");
  }
  preview.addEventListener("pointerup", endDrag);
  preview.addEventListener("pointercancel", endDrag);

  preview.addEventListener("wheel", function(e){
    if(image.hidden) return;
    e.preventDefault();
    var rect = preview.getBoundingClientRect();
    var factor = Math.exp(-e.deltaY * 0.0015);
    factor = Math.max(0.8, Math.min(1.25, factor));
    setZoom(zoom * factor, e.clientX - rect.left, e.clientY - rect.top);
  }, { passive: false });

  preview.addEventListener("keydown", function(e){
    if(image.hidden) return;
    var step = MOVE_STEP * viewW;
    var handled = true;

    if(e.key === "ArrowLeft") moveBy(step, 0);
    else if(e.key === "ArrowRight") moveBy(-step, 0);
    else if(e.key === "ArrowUp") moveBy(0, step);
    else if(e.key === "ArrowDown") moveBy(0, -step);
    else if(e.key === "+" || e.key === "=") setZoom(zoom * ZOOM_STEP);
    else if(e.key === "-" || e.key === "_") setZoom(zoom / ZOOM_STEP);
    else handled = false;

    if(handled) e.preventDefault();
  });

  document.getElementById("resinArtworkZoomIn")?.addEventListener("click", function(){
    setZoom(zoom * ZOOM_STEP);
  });
  document.getElementById("resinArtworkZoomOut")?.addEventListener("click", function(){
    setZoom(zoom / ZOOM_STEP);
  });
  document.getElementById("resinArtworkReset")?.addEventListener("click", function(){
    zoom = 1;
    centerImage();
  });

  document.querySelectorAll("[data-move]").forEach(function(btn){
    btn.addEventListener("click", function(){
      var step = MOVE_STEP * viewW;
      var dir = btn.dataset.move;
      if(dir === "left") moveBy(step, 0);
      else if(dir === "right") moveBy(-step, 0);
      else if(dir === "up") moveBy(0, step);
      else if(dir === "down") moveBy(0, -step);
    });
  });

  function refreshSize(){
    if(!image.hidden && image.naturalWidth){
      measure();
      renderImage();
    }
  }

  window.addEventListener("resize", refreshSize);
  // The section is revealed by the collection script; remeasure when it
  // becomes visible or the layout width changes.
  if(typeof ResizeObserver !== "undefined"){
    new ResizeObserver(refreshSize).observe(preview);
  }

  window.addEventListener("beforeunload", function(){
    if(objectUrl) URL.revokeObjectURL(objectUrl);
  });
})();
