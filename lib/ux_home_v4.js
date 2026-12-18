/** UX Home js - Trying to implement barba 
 */
import barba from '@barba/core'
import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'
import { SplitText } from 'gsap/SplitText'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

// STEP 5 (Claude): bring in the home page module (it exports { init, destroy })
// and the menu script. The nav lives inside the Barba container, so the menu
// has to be set up again after every page change.
import home from './pages/home.js'
import caseStudy from './pages/case_study.js'
import sj_menu, { closeSjMenu } from './sj_menu.js' // MENU CLOSE (Claude): added closeSjMenu

/** Sticky Scroll interaciton.
 * This one works with shorter sections.
 */

gsap.registerPlugin(SplitText)
// gsap.registerPlugin(GSDevTools)
gsap.registerPlugin(ScrollTrigger)

// STEP 5 (Claude): each key must match a data-barba-namespace value in Webflow.
// "home" here matches data-barba-namespace="home" on the Home page's barba_main div.
// Later you'll add more, e.g. { home, case_study }.
const pages = { home, 'case-study':caseStudy }

// STEP 5 (Claude): small helpers that look up the page's namespace and call its
// init() or destroy(). The ?. means "only if this page has an entry in pages",
// so pages we haven't converted yet are simply skipped instead of throwing an error.
// INTRO DELAY (Claude): options is passed through to the page's init(), e.g. { introDelay }.
function initPage(container, options = {}) {
  const namespace = container?.dataset?.barbaNamespace
  pages[namespace]?.init(container, options)
}

function destroyPage(namespace) {
  pages[namespace]?.destroy()
}

// make the mobile size stay the same
ScrollTrigger.normalizeScroll(true)
// ScrollTrigger.config({
//   ignoreMobileResize: true,
// });

// Store original states globally
let splitInstances = []
let originalContent = {}

function page_transition_boilerplate() {
  console.log('page_transition_boilerplate.js is working')
  console.log('GSAP version:', gsap.version)

  // -----------------------------------------
  // OSMO PAGE TRANSITION BOILERPLATE
  // -----------------------------------------

  gsap.registerPlugin(CustomEase)

  // this is telling browser that it doesn't have to worry about restoring scroll position when navigating between pages. can keep or not keep.
  history.scrollRestoration = 'manual'

  // if you include lenis, you can call this instance.
  let lenis = null
  // useful for next lesson
  let nextPage = document
  let onceFunctionsInitialized = false

  // two global checks. one if it has lenis connected.
  const hasLenis = typeof window.Lenis !== 'undefined'
  // another check to see if scrolltrigger is connected.
  const hasScrollTrigger = typeof window.ScrollTrigger !== 'undefined'

  // this is a check for if user prefers reduced motion. important for accessibility.
  const rmMQ = window.matchMedia('(prefers-reduced-motion: reduce)')
  let reducedMotion = rmMQ.matches
  rmMQ.addEventListener?.('change', (e) => (reducedMotion = e.matches))
  rmMQ.addListener?.((e) => (reducedMotion = e.matches))

  // this has helper is going to check if our next page has certain elements and certain functions.
  const has = (s) => !!nextPage.querySelector(s)

  // global variables for a stagger and duration default value.
  let staggerDefault = 0.05
  let durationDefault = 0.6

  // you can set the custom ease as the default here.
  CustomEase.create('osmo', '0.625, 0.05, 0, 1')
  gsap.defaults({ ease: 'osmo', duration: durationDefault })

  // -----------------------------------------
  // FUNCTION REGISTRY
  // -----------------------------------------

  function initOnceFunctions() {
    initLenis()
    if (onceFunctionsInitialized) return
    onceFunctionsInitialized = true

    // Runs once on first load
    // if (has('[data-something]')) initSomething();
  }

  function initBeforeEnterFunctions(next) {
    nextPage = next || document

    // Runs before the enter animation
    // if (has('[data-something]')) initSomething();
  }

  function initAfterEnterFunctions(next) {
    nextPage = next || document

    // STEP 5 (Claude): set up the menu in the new container, then run that page's own
    // animations (home.init(next) on the home page).
    // FIX (Claude): Barba runs the afterEnter hook on the FIRST load too (right after
    // "once"), so this is the only place we need to start the page. Waiting for fonts
    // matches what ux_home_v3 did, so SplitText doesn't split lines before the font loads.
    sj_menu()
    document.fonts.ready.then(() => {
      // FLASH FIX 2 (Claude): show the container FIRST, then init the page. Both run in the
      // same frame, so nothing paints in between. Home's intro hides <html> right away, and a
      // page that has to wait for images (case study) can hide its own container again in init.
      gsap.set(next, { autoAlpha: 1 })
      // INTRO DELAY (Claude): on a page transition, start the intro 0.2s into the column lift.
      // Waiting for the full lift (0.85s) felt too long.
      // First load has no enter animation (enterTimeline is null), so this is 0 = no delay.
      const introDelay = enterTimeline ? 0.2 : 0
      enterTimeline = null
      initPage(next, { introDelay })
    })

    // Runs after enter animation completes
    // if (has('[data-something]')) initSomething();

    if (hasLenis) {
      lenis.resize()
    }

    if (hasScrollTrigger) {
      ScrollTrigger.refresh()
    }
  }

  // -----------------------------------------
  // PAGE TRANSITIONS
  // -----------------------------------------

  // we're no longer going to call gsap direct tweens in the barba transition object. we're going to make it a nice helper function and that's what these helper functions are.

  function runPageOnceAnimation(next) {
    const tl = gsap.timeline()

    tl.call(
      () => {
        resetPage(next)
      },
      null,
      0
    )

    // FIX (Claude): the extra sj_menu() + initPage() call that STEP 5 put here was removed.
    // Barba also runs afterEnter on the first load, so it was starting everything twice.

    return tl
  }

  // COLUMN WIPE TIMING (Claude): remembered so the enter animation knows how much of the
  // cover animation is still left (see runPageEnterAnimation).
  let leaveTimeline = null
  let enterTimeline = null // INTRO DELAY (Claude): the running enter (column lift) timeline

  function runPageLeaveAnimation(current, next) {
    const tl = gsap.timeline({
      onComplete: () => {
        current.remove()

        // FIX: the incoming container is set to position:fixed in beforeEnter (below), which
        // takes it out of normal document flow — it contributes zero height to the page
        // until that's cleared. That clearing otherwise only happens in resetPage(), which
        // doesn't fire until "pageReady" at the very end of the enter timeline (startEnter's
        // delay + its own fade duration). That left a gap, right here at current.remove(),
        // where NEITHER container was contributing height to the page: the old one just got
        // removed, and the new one is still fixed. The document's scrollHeight would briefly
        // collapse, causing the vertical scrollbar to disappear and reappear a moment later —
        // visible as a jitter, more so the longer that gap is and the taller the page is.
        // Clearing position here, the instant the old container leaves the DOM, closes that
        // gap so scrollHeight never collapses. resetPage() still runs its own clearProps at
        // pageReady too — harmless, since clearing already-cleared props is a no-op, and it
        // stays as a safety net for the first-load ("once") path.
        //
        // FIX: window.scrollTo(0,0) has to happen at this exact same moment, not later at
        // resetPage()/pageReady like it originally did. If you'd scrolled down on the
        // outgoing page, the document's scroll position stays at that old, scrolled-down
        // value until resetPage() resets it — so the instant clearProps above returns the
        // incoming container to normal flow, it would render at that old scroll position
        // (showing the new page "mid-scroll") until resetPage() catches up later and snaps it
        // to the top. Resetting scroll here, paired with clearProps, means the container is
        // never in normal flow at a non-zero scroll position. resetPage()'s own
        // scrollTo(0,0) is a harmless no-op repeat after this.
        window.scrollTo(0, 0)
        // STEP 2 (Claude): the page just jumped to the top, so move the overlay up with it
        gsap.set('.barba_column_wipe_transition', { top: 0 })
        gsap.set(next, { clearProps: 'position,top,left,right' })
      },
    })

    if (reducedMotion) {
      // Immediate swap behavior if user prefers reduced motion
      return tl.set(current, { autoAlpha: 0 })
    }

    leaveTimeline = tl // COLUMN WIPE TIMING (Claude)

    // COLUMN WIPE (Claude): from practice repo page_transition_column_wipe.js (runPageLeaveAnimation).
    // Replaces the old page fade, the TEST COLOR background tween and the SVG FADE line:
    // the columns now slide up from the bottom and cover the old page (and its body-level SVGs,
    // since the wipe component sits at z-index 200 on <body>).
    const wipeWrapper = document.querySelector('.barba_column_wipe_transition')
    const wipeColumns = wipeWrapper.querySelectorAll('.barba_column_wipe_transition_column')

    // STEP 1 (Claude): iOS 26 Safari stops drawing position:fixed elements at the top of its
    // bottom toolbar, so each column "jumped" up above the address bar when it came to rest.
    // Normal (absolute) content is drawn behind the toolbar, so switch the overlay to absolute and
    // park it wherever the visitor is currently scrolled to. Set here in JS so the Webflow
    // style (fixed) doesn't need to change. overflow:hidden stops the columns, which start pushed
    // below the box, from making the page taller; touch-action:none blocks swipe-scrolling mid-wipe.
    gsap.set(wipeWrapper, {
      position: 'absolute',
      top: window.scrollY,
      left: 0,
      right: 0,
      overflow: 'hidden',
      touchAction: 'none',
    })

    // keep the next page hidden while the columns cover the screen
    tl.set(next, { autoAlpha: 0 }, 0)

    // show the wipe overlay and let it block clicks during the transition
    tl.set(wipeWrapper, { autoAlpha: 1, pointerEvents: 'auto' }, 0)

    // slide the columns up from below the screen, right-most column first
    tl.fromTo(
      wipeColumns,
      { yPercent: 100 },
      {
        yPercent: 0,
        // MOBILE SAFARI (Claude): keep the 3D transform after the tween ends. With the default
        // force3D:'auto', GSAP drops back to a 2D transform at the end, Safari redraws the column
        // and each one jumped up to sit just above the iPhone address bar.
        force3D: true,
        stagger: { amount: 0.25, from: 'end' },
      },
      0
    )

    return tl
  }

  function runPageEnterAnimation(next) {
    const tl = gsap.timeline()

    if (reducedMotion) {
      // Immediate swap behavior if user prefers reduced motion
      tl.set(next, { autoAlpha: 1 })
      tl.add('pageReady')
      tl.call(resetPage, [next], 'pageReady')
      return new Promise((resolve) => tl.call(resolve, null, 'pageReady'))
    }

    // COLUMN WIPE (Claude): from practice repo page_transition_column_wipe.js (runPageEnterAnimation).
    // Replaces the TEST COLOR background fade. The leave animation has the columns covering the
    // screen by about 0.85s, so at 1s ("startEnter") they slide up and off the top.
    const wipeWrapper = document.querySelector('.barba_column_wipe_transition')
    const wipeColumns = wipeWrapper.querySelectorAll('.barba_column_wipe_transition_column')

    // COLUMN WIPE TIMING (Claude): the practice file always waited a fixed 1s here. But Barba only
    // starts the enter animation once the next page has been downloaded, so on a slow fetch the
    // columns had already been covering the screen for a while and then still waited another 1s.
    // Now: wait only for whatever is left of the cover animation (plus a short 0.15s hold).
    enterTimeline = tl // INTRO DELAY (Claude): so afterEnter can see how much of the lift is left
    const coverTimeLeft = leaveTimeline ? Math.max(0, leaveTimeline.duration() - leaveTimeline.time()) : 0.85
    tl.add('startEnter', coverTimeLeft + 0.15)

    // FLASH FIX (Claude): keep the new page hidden here. initAfterEnterFunctions reveals it
    // right when the page's own intro starts (the practice file revealed it at startEnter).
    tl.set(next, { autoAlpha: 0 }, 0)

    tl.fromTo(
      wipeColumns,
      { yPercent: 0 },
      {
        yPercent: -100,
        force3D: true, // MOBILE SAFARI (Claude): same as the leave tween
        // overwrite + immediateRender:false stop this from fighting the leave tween on the same columns
        overwrite: 'auto',
        immediateRender: false,
        stagger: { amount: 0.25 },
      },
      'startEnter'
    )

    tl.add('pageReady')
    tl.call(resetPage, [next], 'pageReady')

    // hide the overlay again and let clicks through once the columns are gone
    tl.set(wipeWrapper, { autoAlpha: 0, pointerEvents: 'none' }, 'pageReady')

    // COLUMN WIPE (Claude): CHANGE from the practice file. It resolved at 'pageReady' (after the
    // columns are gone). Resolving at 'startEnter' lets Barba run afterEnter (sj_menu + the page's
    // init/intro) while the columns are lifting, so the intro plays as the page is uncovered.
    // The rest of this timeline keeps running after the promise resolves.
    return new Promise((resolve) => {
      tl.call(resolve, null, 'startEnter')
    })
  }

  // -----------------------------------------
  // BARBA HOOKS + INIT
  // -----------------------------------------

  // these are four hooks we use to do stuff in.

  // MENU CLOSE (Claude): if the mobile menu (sj_menu) is open when a link is clicked, close it
  // FIRST and wait for that to finish. The "before" hook runs before both leave and enter, and
  // Barba waits for the returned promise, so the page transition only starts once the menu is shut.
  // closeSjMenu() plays the menu's own timeline in reverse (same animation as the CLOSE button).
  barba.hooks.before(() => closeSjMenu())

  // FLASH FIX 3 (Claude): hide the new container the instant Barba adds it to the page.
  // Without this, the new page could be visible (on top, since it's position: fixed) for one
  // frame before the enter animation's tl.set(next, { autoAlpha: 0 }) ran. That was the quick
  // flash of the Home page when coming back from Blog Settings.
  barba.hooks.nextAdded((data) => {
    gsap.set(data.next.container, { autoAlpha: 0 })
  })

  barba.hooks.beforeEnter((data) => {
    // Position new container on top using position fixed.
    gsap.set(data.next.container, {
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
    })

    // if we have lenis, we're going to stop the scroll so the page freezes.
    if (lenis && typeof lenis.stop === 'function') {
      lenis.stop()
    }

    initBeforeEnterFunctions(data.next.container)
    applyThemeFrom(data.next.container)
  })

  // we're going to destroy any scrolltrigger instances and then initialize them again in afterEnter.
  // STEP 5 (Claude): added "data" so we know which page we just left,
  // and call that page's destroy() before killing ScrollTriggers.
  barba.hooks.afterLeave((data) => {
    destroyPage(data.current.namespace)

    if (hasScrollTrigger) {
      ScrollTrigger.getAll().forEach((trigger) => trigger.kill())
    }
  })

  barba.hooks.enter((data) => {
    initBarbaNavUpdate(data)
  })

  barba.hooks.afterEnter((data) => {
    // Run page functions
    initAfterEnterFunctions(data.next.container)

    // Settle. if we have lenis we'll call a resize
    if (hasLenis) {
      lenis.resize()
      lenis.start()
    }

    if (hasScrollTrigger) {
      ScrollTrigger.refresh()
    }
  })

  barba.init({
    debug: false, // GO LIVE (Claude): was true during development
    // after 7 sec of waiting, it'll timeout and go to regular html so user doesn't wait forever.
    timeout: 7000,
    // if a transition is running, we can't override it and mess with transition.
    preventRunning: true,
    transitions: [
      {
        name: 'default',
        sync: true,

        // First load
        async once(data) {
          initOnceFunctions()

          return runPageOnceAnimation(data.next.container)
        },

        // Current page leaves
        async leave(data) {
          // normally we would do a gsap function in here but instead we're going to do the runPageLeaveAnimation function that covers it.
          return runPageLeaveAnimation(
            data.current.container,
            data.next.container
          )
        },

        // New page enters
        async enter(data) {
          return runPageEnterAnimation(data.next.container)
        },
      },
    ],
  })

  // -----------------------------------------
  // GENERIC + HELPERS
  // -----------------------------------------

  const themeConfig = {
    light: {
      nav: 'dark',
      transition: 'light',
    },
    dark: {
      nav: 'light',
      transition: 'dark',
    },
  }

  // this function is going to help switch between different color themes.
  function applyThemeFrom(container) {
    const pageTheme = container?.dataset?.pageTheme || 'light'
    const config = themeConfig[pageTheme] || themeConfig.light

    document.body.dataset.pageTheme = pageTheme
    const transitionEl = document.querySelector('[data-theme-transition]')
    if (transitionEl) {
      transitionEl.dataset.themeTransition = config.transition
    }

    const nav = document.querySelector('[data-theme-nav]')
    if (nav) {
      nav.dataset.themeNav = config.nav
    }
  }

  // can change lenis settings here
  function initLenis() {
    if (lenis) return // already created
    if (!hasLenis) return

    lenis = new Lenis({
      lerp: 0.165,
      wheelMultiplier: 1.25,
    })

    if (hasScrollTrigger) {
      lenis.on('scroll', ScrollTrigger.update)
    }

    gsap.ticker.add((time) => {
      lenis.raf(time * 1000)
    })

    gsap.ticker.lagSmoothing(0)
  }

  // cleans up new page.
  function resetPage(container) {
    window.scrollTo(0, 0)
    gsap.set(container, { clearProps: 'position,top,left,right' })

    if (hasLenis) {
      lenis.resize()
      lenis.start()
    }
  }

  // if you're resizing window, it helps.
  function debounceOnWidthChange(fn, ms) {
    let last = innerWidth,
      timer
    return function (...args) {
      clearTimeout(timer)
      timer = setTimeout(() => {
        if (innerWidth !== last) {
          last = innerWidth
          fn.apply(this, args)
        }
      }, ms)
    }
  }

  // any sibling of your main is not going to be changed when transitioning pages (like a nav).
  function initBarbaNavUpdate(data) {
    var tpl = document.createElement('template')
    tpl.innerHTML = data.next.html.trim()
    var nextNodes = tpl.content.querySelectorAll('[data-barba-update]')
    var currentNodes = document.querySelectorAll('nav [data-barba-update]')

    currentNodes.forEach(function (curr, index) {
      var next = nextNodes[index]
      if (!next) return

      // Aria-current sync
      var newStatus = next.getAttribute('aria-current')
      if (newStatus !== null) {
        curr.setAttribute('aria-current', newStatus)
      } else {
        curr.removeAttribute('aria-current')
      }

      // Class list sync
      var newClassList = next.getAttribute('class') || ''
      curr.setAttribute('class', newClassList)
    })
  }

  // -----------------------------------------
  // YOUR FUNCTIONS GO BELOW HERE
  // -----------------------------------------

  // anything you want to add to your project like osmo resources or your own functions, you can put here.
}

// if (document.body.classList.contains('page_transition_boilerplate')) {
page_transition_boilerplate()
// }

export default page_transition_boilerplate
