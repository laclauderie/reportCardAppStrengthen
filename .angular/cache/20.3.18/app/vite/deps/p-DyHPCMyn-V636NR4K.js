import {
  findClosestIonContent,
  scrollToTop
} from "./chunk-U2OWF6YA.js";
import {
  componentOnReady
} from "./chunk-QBAXNUYH.js";
import {
  readTask,
  writeTask
} from "./chunk-MBSQMIAP.js";
import {
  __async
} from "./chunk-EGSMBJJY.js";

// node_modules/@ionic/core/components/p-DyHPCMyn.js
var startStatusTap = () => {
  const win = window;
  win.addEventListener("statusTap", () => {
    readTask(() => {
      const width = win.innerWidth;
      const height = win.innerHeight;
      const el = document.elementFromPoint(width / 2, height / 2);
      if (!el) {
        return;
      }
      const contentEl = findClosestIonContent(el);
      if (contentEl) {
        new Promise((resolve) => componentOnReady(contentEl, resolve)).then(() => {
          writeTask(() => __async(null, null, function* () {
            contentEl.style.setProperty("--overflow", "hidden");
            yield scrollToTop(contentEl, 300);
            contentEl.style.removeProperty("--overflow");
          }));
        });
      }
    });
  });
};
export {
  startStatusTap
};
/*! Bundled license information:

@ionic/core/components/p-DyHPCMyn.js:
  (*!
   * (C) Ionic http://ionicframework.com - MIT License
   *)
*/
//# sourceMappingURL=p-DyHPCMyn-V636NR4K.js.map
