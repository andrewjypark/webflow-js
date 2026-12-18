/** Rejoice Menu - https://rejouice.com/
 * From sj file.
 */

// import { gsap } from 'gsap'
// gsap.registerPlugin(SplitText)
// gsap.registerPlugin(GSDevTools)


const rejoice_tl = gsap.timeline({ paused: true });

// STEP 1 (Claude): iOS 26 Safari stops drawing position:fixed elements at the top of its bottom
// toolbar, so on phones the menu's dark panel stopped just above the address bar. Normal
// (absolute) content IS drawn behind the toolbar. So while the menu is open on tablet/phone
// (<= 991px, where Webflow makes the overlay 100vh tall), un-fix the nav and the overlay: switch
// them to position:absolute at the exact same spot on screen, then put them back on close.
// Desktop is untouched.
const MENU_PIN_MEDIA = '(max-width: 991px)'
const MENU_PIN_PROPS = 'position,top,left,right,bottom,width,height,touchAction'

// moves an absolutely positioned element so its top-left corner lands at (x, y) on screen,
// whatever its containing block is
function placeOnScreen(el, x, y) {
  const rect = el.getBoundingClientRect()
  const style = getComputedStyle(el)
  gsap.set(el, {
    top: (parseFloat(style.top) || 0) + (y - rect.top),
    left: (parseFloat(style.left) || 0) + (x - rect.left),
  })
}

function pinMenuToPage() {
  if (!window.matchMedia(MENU_PIN_MEDIA).matches) return
  const overlay = document.querySelector('.sj_menu_menu-overlay')
  if (!overlay) return

  // the nav is position:fixed too, and anything inside a fixed element gets clipped with it
  const nav = overlay.closest('#sj_sticky_nav')
  if (nav && getComputedStyle(nav).position === 'fixed') {
    const navRect = nav.getBoundingClientRect()
    gsap.set(nav, { position: 'absolute', top: 0, left: 0, right: 'auto', bottom: 'auto', width: navRect.width })
    placeOnScreen(nav, navRect.left, navRect.top)
  }

  gsap.set(overlay, {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 'auto',
    bottom: 'auto',
    width: document.documentElement.clientWidth,
    height: '100lvh', // full screen height, including the area behind the toolbar
    touchAction: 'none', // a swipe on the open menu can't scroll the page underneath
  })
  placeOnScreen(overlay, 0, 0)
}

function unpinMenu() {
  const overlay = document.querySelector('.sj_menu_menu-overlay')
  if (!overlay) return
  const nav = overlay.closest('#sj_sticky_nav')
  gsap.set(nav ? [nav, overlay] : overlay, { clearProps: MENU_PIN_PROPS })
}

function sj_menu() {
  console.log('sj_menu.js is working')

  function init() {

    console.log('sj_menu init function is working')
    
    // Remove existing event listeners to prevent duplicates
    const openBtn = document.querySelector(".sj_menu_menu-open-btn");
    const closeBtn = document.querySelector(".sj_menu_menu-close-btn");
    
    if (openBtn) {
      openBtn.replaceWith(openBtn.cloneNode(true));
    }
    if (closeBtn) {
      closeBtn.replaceWith(closeBtn.cloneNode(true));
    }

    // Reset timeline and clear any existing animations
    rejoice_tl.clear();
    // BARBA (Claude): pause(0) also rewinds the playhead to the start. clear() alone keeps the old
    // playhead, so after a Barba transition the rebuilt timeline could render the menu OPEN on the
    // new page and then animate it closed. On a normal first load this is the same as before.
    rejoice_tl.pause(0);
    
    // Reset menu elements to initial state
    gsap.set(".sj_menu_menu-overlay", {
      clipPath: "polygon(0 0, 100% 0, 100% 0, 0 0)",
      clearProps: "pointerEvents"
    });
    gsap.set(".sj_menu_menu-link, .sj_menu_btn", {
      opacity: 1,
      y: 0,
      clearProps: "all"
    });
    gsap.set(".sj_menu_video-preview", {
      height: "1px"
    });

    // gsap.from("html", {duration: 0, autoAlpha:0})

    rejoice_tl
      .to(".sj_menu_menu-overlay", {
        duration: 1,
        clipPath: "polygon(0 0, 100% 0, 100% 100%, 0 100%)",
        ease: "power2.out",
      })
      .from(
        ".sj_menu_menu-link, .sj_menu_btn",
        {
          opacity: 0,
          y: 60,
          stagger: 0.05,
          duration: 0.75,
          ease: "power1.inOut",
        },
        "<",
      )
      // .from(
      //   "sj_banner_1_icon_group_container.menu_overlay",
      //   {
      //     opacity: 0,
      //     y: 100,
      //     duration: 1
      //   },
      //   "<"
      // // )
      // .from(".sj_menu_video-preview",
      //   {
      //     height: "1px",
      //   },
      //   "<")
      .to(
        ".sj_menu_video-preview",
        {
          duration: 1,
          height: "200px",
          ease: "power2.out",
          // opacity: 100
        },
        "<"
        // "<=+10",
      )
      // .to(
      //   ".sj_menu_menu-divider",
      //   {
      //     duration: 2,
      //     width: "100%",
      //     ease: "power4.out",
      //   },
      //   "<",
      // )
  
    function openMenu() {
      rejoice_tl.eventCallback("onReverseComplete", unpinMenu); // STEP 1 (Claude)
      pinMenuToPage(); // STEP 1 (Claude)
      document.querySelector(".sj_menu_menu-overlay").style.pointerEvents = "all";
      rejoice_tl.play();
    }
  
    function closeMenu() {
      document.querySelector(".sj_menu_menu-overlay").style.pointerEvents = "none";
      rejoice_tl.reverse();
    }
  
    document.querySelector(".sj_menu_menu-open-btn").addEventListener("click", openMenu);
    document
      .querySelector(".sj_menu_menu-close-btn")
      .addEventListener("click", closeMenu);
    
    // Close menu when clicking outside
    document.addEventListener("click", function(event) {
      const menu = document.querySelector("#sj_sticky_nav");
      const menuOverlay = document.querySelector(".sj_menu_menu-overlay");
      
      // Check if menu is open and click is outside the menu
      if (menuOverlay && menuOverlay.style.pointerEvents === "all" && 
          menu && !menu.contains(event.target)) {
        closeMenu();
      }
    });
    
    rejoice_tl.reverse();
  
    
    // GSDevTools.create({})

    
  }

  // Initialize once - either immediately or on load
  let hasInitialized = false;

  const initOnce = () => {
    if (hasInitialized) return;
    hasInitialized = true;
    init();
  };

  // Try to initialize immediately
  initOnce();

  // Also try on load in case DOM wasn't ready
  window.addEventListener("load", initOnce);
}

if (document.body.classList.contains('sj_menu')) {
  sj_menu();
}

// BARBA (Claude): close the menu (if it's open) and resolve when it has finished closing.
// ux_home_v4.js calls this in barba.hooks.before, so the page transition waits for the menu.
export function closeSjMenu() {
  const overlay = document.querySelector(".sj_menu_menu-overlay");
  const isOpen = overlay && overlay.style.pointerEvents === "all";
  if (!isOpen) return Promise.resolve();

  overlay.style.pointerEvents = "none";
  return new Promise((resolve) => {
    rejoice_tl.timeScale(1.5); // close a bit faster than it opens
    rejoice_tl.eventCallback("onReverseComplete", () => {
      // pause(0) BEFORE timeScale(1): in GSAP, a positive timeScale also un-reverses the
      // timeline, so without the pause it would start playing forward (re-opening the menu).
      rejoice_tl.pause(0);
      rejoice_tl.timeScale(1);
      rejoice_tl.eventCallback("onReverseComplete", null);
      unpinMenu(); // STEP 1 (Claude): put the nav and overlay back to position:fixed
      resolve();
    });
    rejoice_tl.reverse();
  });
}

export default sj_menu