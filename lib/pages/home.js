/**
 * ux_page_home_v1 (lib/pages/home.js)
 * ------------------------------------------------------------------------------------------
 * The homepage animations, rebuilt from lib/ux_home_v3.js so they can run inside Barba page
 * transitions. ux_home_v3.js is left untouched as history. This file is NOT loaded by Webflow
 * directly: lib/ux_home_v4.js imports it and decides when it runs.
 *
 * WHAT CHANGED FROM ux_home_v3.js
 *
 * 1. It no longer starts itself.
 *    - v3 ran on its own: a body-class check at the bottom
 *      (document.body.classList.contains("ux_home_v3")) called ux_home_v3(), which waited for
 *      DOMContentLoaded + document.fonts.ready + two requestAnimationFrames (initializeOnce)
 *      and then called init().
 *    - Here, the body-class check and initializeOnce are removed. Barba never replaces <body>,
 *      only the [data-barba="container"] element, so after a page change the body class would
 *      still belong to whichever page you first landed on. ux_home_v4.js now looks at the
 *      container's data-barba-namespace ("home") and calls init() at the right time:
 *        - first page load: in runPageOnceAnimation(), after document.fonts.ready
 *        - after a transition: in initAfterEnterFunctions()
 *
 * 2. It exports { init, destroy } instead of a function that runs everything.
 *    - The outer function ux_page_home_v1() (was ux_home_v3()) now only sets things up and
 *      returns { init, destroy }. It is called once at the bottom of this file, and the
 *      result is the default export.
 *    - init(container): runs the homepage animations inside that Barba container.
 *    - destroy(): called by ux_home_v4.js when you LEAVE the home page.
 *      For now it's a placeholder (Part B will fill it in from killAll()).
 *
 * 3. Element lookups are scoped to the Barba container ("root").
 *    - New module-level variable: let root = document. init(container) sets
 *      root = container || document.
 *    - Every document.querySelector / querySelectorAll for homepage elements became
 *      root.querySelector / root.querySelectorAll (banner text, nav links, marquee,
 *      case-study cards, SplitText line cleanup, SVG decoration cleanup).
 *    - Why: during a sync transition the old and new containers are on screen at the same
 *      time, and document.querySelector could grab elements from the page that's leaving.
 *    - Left on document on purpose: document.head / document.getElementById for the injected
 *      <style> tag, document.body, document.fonts, and gsap targets like 'html'.
 *
 * 4. sj_menu is no longer imported or started here.
 *    - The nav is inside the Barba container, so it's a fresh element after every
 *      transition. ux_home_v4.js imports sj_menu and calls it on first load and after
 *      every page change.
 *
 * 5. Removed the refresh-only scroll reset (performance.navigation.type === 1).
 *    - Barba's leave animation already calls window.scrollTo(0, 0) on every page change.
 *
 * 6. Renamed ux_home_v3 -> ux_page_home_v1 (function name and console messages only;
 *    no CSS classes or Webflow selectors depended on that name).
 *
 * 7. Cleanup: removed dead commented-out code, pasted instruction notes, the unused
 *    hasInitialized variable, the console.trace in init(), and the "is working" log.
 *
 * STILL TO DO (Part B)
 *    - Write a real destroy(): killAll() without its re-init at the end and without
 *      gsap.killTweensOf("*") (that would also kill the page transition's tweens), and
 *      without clearing props on 'html' (that would re-hide the site via the
 *      html { visibility: hidden } rule in Webflow's head code).
 *    - initialLoadComplete is never set to true anymore (initializeOnce used to do that),
 *      so the resize handler currently always exits early. Fix when the resize listener
 *      moves into init().
 *    - ux_home_marquee() still runs once when this file is imported (root is still
 *      document then) and adds a resize listener per marquee. Move it into init() and
 *      undo it in destroy().
 *    - The gsap.set([...class strings...]) lists in killAll() and sct_text_decoration_svg.js
 *      still search the whole document.
 * ------------------------------------------------------------------------------------------
 */

// PATH FIX (Claude): this file lives one folder deeper (lib/pages/) than ux_home_v3.js (lib/),
// so relative paths need one more "../" to reach the same files.
import '../../src/styles/style.css';

import { gsap } from 'gsap'
// GO LIVE FIX (Claude): import the plugins from npm too. Without these, this file used
// Webflow's global ScrollTrigger/SplitText, which stopped our bundled ScrollTrigger from starting.
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
// gsap.registerPlugin(GSDevTools);
gsap.registerPlugin(SplitText);
gsap.registerPlugin(ScrollTrigger);

// STEP 1 (Claude): sj_menu import removed. The nav is inside the Barba container,
// so ux_home_v4.js now calls sj_menu() after every page change instead.

// BARBA (Claude): use the Barba-safe copy. It scopes word lookups to the container,
// removes its own SVGs + resize listeners, and does NOT auto-run on import.
// Was: import sct_text_decoration_svg from '../sct_text_decoration_svg.js';
import sct_text_decoration_svg, { cleanupTextDecorations } from '../sct_text_decoration_svg_barba.js';


// STEP 1 (Claude): the refresh-only scroll reset (performance.navigation.type === 1) was
// removed. Barba's leave animation already does window.scrollTo(0, 0) on every page change.

// STEP 3 (Claude): "root" is where this file looks for homepage elements.
// It starts as the whole document, and init(container) switches it to the Barba
// container. During a transition the old and new pages are both on screen, so
// searching only inside the new container avoids grabbing the page that's leaving.
let root = document

// Store original states globally
let splitInstances = [];
let originalContent = {};
let banner_text_tl = null; // reference to the intro timeline, so we can wait for it to finish

// PART B: things the marquee creates, so cleanup can undo them
let marqueeTweens = []
let marqueeClones = []
let marqueeResizeHandlers = []

function ux_page_home_v1() {

  // Function to wrap lines in container divs with overflow:hidden
  function wrapLines(lines) {
    lines.forEach(line => {
      const wrapper = document.createElement('div');
      wrapper.className = 'split-line-container';
      wrapper.style.overflow = 'hidden';

      line.parentNode.insertBefore(wrapper, line);
      wrapper.appendChild(line);
    });
  }

  // Advanced cleanup function for SplitText
  function cleanupSplitText() {
    // console.log("Cleaning up SplitText instances");

    splitInstances.forEach(instance => {
      if (instance && typeof instance.revert === 'function') {
        try {
          instance.revert();
        } catch (e) {
          console.warn("Error reverting SplitText:", e);
        }
      }
    });

    splitInstances = [];

    const wrappers = root.querySelectorAll('.split-line-container');
    wrappers.forEach(wrapper => {
      try {
        while (wrapper.firstChild) {
          wrapper.parentNode.insertBefore(wrapper.firstChild, wrapper);
        }
        if (wrapper.parentNode) {
          wrapper.parentNode.removeChild(wrapper);
        }
      } catch (e) {
        console.warn("Error removing wrapper:", e);
      }
    });

    const lines = root.querySelectorAll('.split-line');
    lines.forEach(line => {
      try {
        while (line.firstChild) {
          line.parentNode.insertBefore(line.firstChild, line);
        }
        if (line.parentNode) {
          line.parentNode.removeChild(line);
        }
      } catch (e) {
        console.warn("Error removing line:", e);
      }
    });
  }

  // Main initialization function
  // STEP 3 (Claude): init now receives the Barba container (from initPage() in ux_home_v4.js)
  // and points "root" at it, so every root.querySelector below stays inside this page.
  // INTRO DELAY (Claude): options.introDelay = seconds to wait before the intro starts.
  // ux_home_v4.js passes 0 on first load and "time until the columns are gone" after a transition.
  function init(container, options = {}) {
    root = container || document
    console.log('🔵 ux_page_home_v1.js init called at:', new Date().toISOString());

    // NOTE: sj_menu() handles its own initialization via window.load event
    // Don't call it here to avoid double initialization during animation


    // regular marquee
    function ux_home_marquee() {

      // Get all marquees instead of just the first one using querySelectorAll
      // This is the key fix - we need to select ALL marquees, not just the first one
      const ms_marquees = root.querySelectorAll('.ms_marquee')
      console.log(`Found ${ms_marquees.length} marquees`)

      // If no marquees exist, exit function to prevent errors
      if (!ms_marquees.length) {
        return
      }

      // Create an array to store all the tweens so we can reference them later if needed
      const tweens = []

      // Loop through each marquee element to set up animations individually
      ms_marquees.forEach((ms_marquee, index) => {
        // Get the first child of the marquee, which contains the content to animate
        const ms_marquee_content = ms_marquee.firstChild
        if (!ms_marquee_content) {
          return // Skip this iteration if there's no content
        }

        // Clone the content to create an infinite scroll effect
        // We need two copies of the content to create a seamless loop
        const ms_marquee_content_clone = ms_marquee_content.cloneNode(true)
        ms_marquee.append(ms_marquee_content_clone)
        marqueeClones.push(ms_marquee_content_clone)

        // Initialize tween variable for this specific marquee instance
        let ms_tween

        // Function to create or recreate the marquee animation
        const playMarquee = () => {
          // If the tween already exists, store its progress so we can resume from same position
          // This prevents the animation from resetting during window resize
          let ms_progress = ms_tween ? ms_tween.progress() : 0

          // Kill existing tween before creating a new one (prevents animation duplicates)
          ms_tween && ms_tween.progress(0).kill()

          // Calculate the width of the content element
          // This needs to be recalculated on resize to ensure proper animation
          const ms_width = parseInt(
            getComputedStyle(ms_marquee_content).getPropertyValue('width'),
            10
          )

          // Get the gap between elements (used in the calculation for smooth animation)
          const ms_gap = parseInt(
            getComputedStyle(ms_marquee_content).getPropertyValue('column-gap'),
            10
          )

          // Calculate how far to move the elements (negative value to move left)
          // We move exactly the width + gap to create a perfect loop
          const distanceToTranslate = -1 * (ms_gap + ms_width)

          // Create the GSAP animation for this marquee
          // fromTo lets us define both start and end positions
          ms_tween = gsap.fromTo(
            ms_marquee.children, // Animate both the original and cloned content
            { x: 0 }, // Start position
            {
              x: distanceToTranslate, // End position
              duration: 30, // Animation time in seconds
              ease: 'none', // Linear movement (no easing)
              repeat: -1, // Repeat indefinitely
            }
          )

          // Restore the previous progress if this is a recreation of the animation
          ms_tween.progress(ms_progress)

          // Store reference to this marquee's tween in our array
          tweens[index] = ms_tween
          marqueeTweens[index] = ms_tween
        }

        // Initialize the animation for this marquee
        playMarquee()

        // Set up a resize handler for this specific marquee with debounce
        // This ensures the animation adjusts properly when the window size changes
        const onMarqueeResize = ms_debounce(() => { playMarquee() })
        window.addEventListener('resize', onMarqueeResize)
        marqueeResizeHandlers.push(onMarqueeResize)
      })

      // Debounce function to prevent excessive function calls during resize
      // This improves performance by waiting until resizing stops before recalculating
      function ms_debounce(func) {
        var timer
        return function (event) {
          if (timer) clearTimeout(timer)
          timer = setTimeout(
            () => {
              func()
            },
            500, // Wait 500ms after last resize event before executing
            event
          )
        }
      }

    }
    ux_home_marquee()


    // Clear previous states
    splitInstances = [];
    originalContent = {};


    // Add CSS for properly hiding split lines
    const styleId = 'split-line-styles';
    if (!document.getElementById(styleId)) {
      const styleElement = document.createElement('style');
      styleElement.id = styleId;
      styleElement.textContent = `
        .split-line-container {
          overflow: hidden !important;
          display: block !important;
          position: relative !important;
        }
        .split-line {
          position: relative !important;
          display: block !important;
        }
        /* SplitText wraps words/chars in inline-block divs, and text-decoration
           doesn't propagate into inline-block children, so the link underline
           disappears. The subheader animates whole lines, so the word/char divs
           inside links can safely be inline to bring the underline back. */
        .sj_banner_4_subheader_text a div {
          display: inline !important;
        }
      `;
      document.head.appendChild(styleElement);
    }



    // Register slideUp effect
    gsap.registerEffect({
      name: "slideUp",
      extendTimeline: true,
      defaults: {
        y: "110%",
        x: 0
      },
      effect: (targets, config) => {
        let tl = gsap.timeline();
        tl.from(targets, {
          duration: config.duration || 1,
          x: config.x,
          y: config.y,
          stagger: config.stagger || {
            each: 0.03,
            ease: "power1.in"
          }
        });
        return tl;
      }
    });


    // Banner text elements (query AFTER sj_menu clones elements)
    let ux_nav_link_home = root.querySelector("#ux_nav_link_home");
    let ux_nav_link_menu = root.querySelector("#ux_nav_link_menu");

    let sj_banner_4_header_text = root.querySelectorAll(".sj_banner_4_header_text");
    // Only split/animate the subheader instance(s) actually visible at this breakpoint.
    // querySelectorAll(".sj_banner_4_subheader_text") matches EVERY element with that class,
    // including the display_none / off-breakpoint "diff_placement" duplicates built for other
    // screen sizes. Those hidden duplicates were still being fed into the same SplitText call,
    // so their words sat in the middle of the shared stagger array and padded out a silent gap
    // before the second visible block started animating. Filtering to offsetParent !== null
    // drops anything with display:none, leaving only what's actually on screen.
    let sj_banner_4_subheader_text = Array.from(
      root.querySelectorAll(".sj_banner_4_subheader_text")
    ).filter(el => el.offsetParent !== null);
    let ux_home_marquee_js = root.querySelector(".ap_grid_container.ux_home_swiper_js");



    // Split text for banner elements
    let split_ux_nav_link_home = new SplitText(ux_nav_link_home, { type: "chars, words" });
    let split_ux_nav_link_menu = new SplitText(ux_nav_link_menu, { type: "chars, words" });

    let split_sj_banner_4_header_text = new SplitText(sj_banner_4_header_text, { type: "chars, words" });
    // "lines" added so both visible subheader blocks (the eyebrow line + the boilerplate line)
    // get treated as one continuous stack of lines and slide up together, instead of animating
    // word-by-word per block.
    let split_sj_banner_4_subheader_text = new SplitText(sj_banner_4_subheader_text, { type: "chars, words, lines" });
    // Mask each line the same way the case-study card text does, so the slide-up reveal
    // doesn't show lines poking out of their row before they animate in.
    wrapLines(split_sj_banner_4_subheader_text.lines);


    // Store original content for banner elements
    originalContent['ux_nav_link_home'] = 'HOME';
    originalContent['ux_nav_link_menu'] = 'MENU';

    // Store banner SplitText instances
    splitInstances.push(
      split_ux_nav_link_home,
      split_ux_nav_link_menu,
      split_sj_banner_4_header_text,
      split_sj_banner_4_subheader_text
    );

    // sct_text_decoration_svg.js - get the SVG elements array AFTER SplitText
    const sct_decoration_svg_elements = sct_text_decoration_svg(root) // BARBA (Claude): pass root so it only finds words in this page

    // Set initial state for SVG decoration elements to hide them
    gsap.set(sct_decoration_svg_elements, { opacity: 0 });

    // STEP D (Claude): the column wipe lives inside <html> (on <body>), so fading <html> in from 0
    // would hide the columns too. Instead: make <html> visible right away (it starts hidden on first
    // load from the head CSS), and fade in only this page's container (root).
    gsap.set("html", { autoAlpha: 1 })

    // Banner text timeline
    banner_text_tl = gsap.timeline({ delay: options.introDelay || 0 }) // INTRO DELAY (Claude)
    banner_text_tl
      .from(root === document ? "html" : root, { // STEP D (Claude): was "html"
        autoAlpha: 0,
        ease: "power1.in"
      }, "banner_text_tl_start"
      )
      .slideUp(split_ux_nav_link_home.chars, {},
        "banner_text_tl_start+=0"
      )
      .slideUp(split_ux_nav_link_menu.chars, {}, "banner_text_tl_start+=0")
      .slideUp(split_sj_banner_4_header_text.chars, {}, "banner_text_tl_start+=0.1")
      // Animating .lines instead of .words: with only the eyebrow line(s) + boilerplate
      // line(s) now in the array (see filter above), this reads as one block sliding up
      // line by line, back-to-back, instead of two separately-timed word stutters.
      // each:0.06 was tuned for a long word array; with far fewer targets (lines) it'll
      // likely look too quick — bump toward 0.12-0.18 if you want more separation between lines.
      .slideUp(split_sj_banner_4_subheader_text.lines, {
        duration: 0.8,
        stagger: {
          each: 0.12,
          ease: "power1.in"
        }
      }, "banner_text_tl_start+=0.5")

      // marquee animation
      .from(ux_home_marquee_js, {
        duration: 1,
        opacity: 0
      }, "banner_text_tl_start+=1.5")

      // SVG decorations fade in
      .fromTo([...sct_decoration_svg_elements],
        {
          opacity: 0,
        },
        {
          opacity: 0.7,
          duration: 1,
          ease: 'power1.out'
        }, "banner_text_tl_start+=2.0")


    // Case studies loop with full animations
    let ap_grid_container_ux_home_cs = root.querySelectorAll(".ap_grid_container.ux_home_cs");

    ap_grid_container_ux_home_cs.forEach((element, index) => {

      let sc_1_card_text_header = element.querySelector(".sc_1_card_text_header");
      let ux_card_company_name_text = element.querySelector(".ux_card_company_name_text");
      let building_icon_svg = element.querySelector(".building_icon_svg");
      let sc_1_card_text_subheader = element.querySelector(".sc_1_card_text_subheader");
      let ux_btn_parent = element.querySelector(".ux_btn_parent");


      // for videos on homepage
      let ux_home_cs_card_image_wrapper_v3 = element.querySelector(".ux_home_cs_card_image_wrapper_v3");
      let ux_home_cs_image_slot = element.querySelector(".ux_home_cs_image_slot");
      let ux_home_cs_image = element.querySelector(".ux_home_cs_image");

      // Select any video element within this card (works for all video IDs)
      let video = element.querySelector('video');

      // Store original content for each card
      originalContent[`header_${index}`] = sc_1_card_text_header ? sc_1_card_text_header.innerHTML : '';
      originalContent[`subheader_${index}`] = sc_1_card_text_subheader ? sc_1_card_text_subheader.innerHTML : '';

      let split_sc_1_card_text_header = new SplitText(sc_1_card_text_header, { type: "chars, words, lines" });
      let split_sc_1_card_text_subheader = new SplitText(sc_1_card_text_subheader, { type: "chars, words, lines" });

      // Store card SplitText instances
      splitInstances.push(
        split_sc_1_card_text_header,
        split_sc_1_card_text_subheader
      );

      // Apply wrappers to all text elements lines
      wrapLines(split_sc_1_card_text_header.lines);
      wrapLines(split_sc_1_card_text_subheader.lines);

      const ux_home_cs_animation = () => {

        const tl_ux_home_cs = gsap.timeline({
          defaults: {
            ease: 'power3.inOut',
            duration: 2,
          }
        });


        tl_ux_home_cs
          .addLabel("tl_ux_home_cs_start")
          .slideUp(split_sc_1_card_text_header.lines, {
            duration: 0.8,
          }, "tl_ux_home_cs_start")
          .slideUp(building_icon_svg, {}, "tl_ux_home_cs_start+=0.4")
          .slideUp(ux_card_company_name_text, {}, "tl_ux_home_cs_start+=0.4")
          .from(ux_home_cs_image, {
            xPercent: -102,
            ease: 'power1.out',
            duration: 1.2
          }, "tl_ux_home_cs_start+=0.4")
          .from(ux_home_cs_image_slot, {
            xPercent: 102,
            ease: 'power1.out',
            duration: 1.2
          }, "tl_ux_home_cs_start+=0.4")
          .slideUp(split_sc_1_card_text_subheader.lines, {
            duration: 0.8,
            stagger: 0.3
          }, "tl_ux_home_cs_start+=0.7")
          .slideUp(ux_btn_parent, {}, "tl_ux_home_cs_start+=0.9")


          .from(ux_home_cs_card_image_wrapper_v3, {
            borderColor: 'transparent',
            duration: .7
          }, "tl_ux_home_cs_start+=1.2")


        // .from(ux_home_cs_card_image_wrapper_v3, {
        //   outlineColor: 'transparent',
        //   outlineOffset:'0px',
        //   duration:0.7
        // }, "tl_ux_home_cs_start+=1.2")

        return tl_ux_home_cs;
      };

      // Create individual timeline for each element
      let elementTimeline = gsap.timeline({
        paused: true,
        // i previously used this so the first case study could work with scrolltrigger and it would just have a little delay. 
        delay: index === 0 ? 1.3 : 0
      });
      elementTimeline.add(ux_home_cs_animation());

      // ScrollTrigger for desktop
      ScrollTrigger.create({
        trigger: element,
        start: "top 85%",
        end: "top 20%",
        toggleActions: "play none none none",
        animation: elementTimeline,
        id: `desktop-card-${index}`,
        // markers:true
      });

      // Scrolltrigger for videos 
      if (video) {
        let videoHasEnded = false;

        video.addEventListener('ended', () => {
          videoHasEnded = true;
        });

        ScrollTrigger.create({
          trigger: video,
          start: "top 100%",
          end: "50% top",
          // markers:true,
          onEnter: () => {
            if (!videoHasEnded) video.play();
          },
          onLeave: () => video.pause(),
          onEnterBack: () => {
            if (!videoHasEnded) video.play();
          },
          onLeaveBack: () => video.pause(),
        })
      }


    });


    // PART B: listen for resize only while Home is showing (destroy() removes it)
    window.addEventListener('resize', onWindowResize)

    // PART B: allow resize re-inits once the intro finishes (initializeOnce used to do this)
    initialLoadComplete = false
    banner_text_tl.eventCallback('onComplete', () => {
      ScrollTrigger.refresh()
      gsap.delayedCall(0.3, () => { initialLoadComplete = true })
    })




    // Cleanup function for desktop
    return () => {
      // console.log("🖥️ Cleaning up desktop animations");

      // Remove ALL SVG decoration elements created by sct_text_decoration_svg.js
      // DON'T remove the .sct_text_decoration_word spans - those are the target elements!
      const svgPatterns = [
        'svg[id^="text-border-line-"]',
        'svg[id^="text-border-ellipse-"]',
        'svg[id^="text-border-rectangle-"]',
        'svg[id^="highlight-"]',
        'svg[id^="underline-"]'
      ];

      let totalRemoved = 0;
      svgPatterns.forEach(pattern => {
        const svgs = root.querySelectorAll(pattern);
        svgs.forEach(svg => svg.remove());
        totalRemoved += svgs.length;
      });
      console.log(`Removed ${totalRemoved} SVG decoration elements`);

      // Clean up SplitText instances
      cleanupSplitText();

      // Clear GSAP properties
      gsap.set(inRoot([
        '.ap_grid_container.ux_home_cs',
        '.ux_home_cs_image_hult',
        '.ux_home_cs_image_hult_img',
        '.ux_home_cs_image_start',
        '.split-line',
        '.split-line-container'
      ]), {
        clearProps: "all"
      });

      // Kill desktop ScrollTriggers
      ScrollTrigger.getAll().forEach(trigger => {
        if (trigger.vars.id && trigger.vars.id.includes('desktop-')) {
          trigger.kill();
        }
      });

      // Clear arrays
      splitInstances = [];
      originalContent = {};
    };


  }


  // PART B: undo everything ux_home_marquee() created
  function cleanupMarquee() {
    marqueeTweens.forEach(t => t && t.kill())
    marqueeClones.forEach(el => el.remove())
    marqueeResizeHandlers.forEach(fn => window.removeEventListener('resize', fn))
    marqueeTweens = []
    marqueeClones = []
    marqueeResizeHandlers = []
  }

  // SCOPE (Claude): turn a list of class selectors into the matching elements
  // INSIDE this page's container only. Plain strings like '.split-line' would
  // match elements on the incoming page too while both containers are on screen.
  function inRoot(selectors) {
    return selectors.flatMap(sel => [...root.querySelectorAll(sel)])
  }

  // Kill and reset all animations and properties
  function cleanup() {
    console.log('=== KILL ALL DEBUG ===')

    // Kill all active tweens first
    cleanupMarquee()
    if (banner_text_tl) banner_text_tl.kill()
    gsap.killTweensOf(root.querySelectorAll('*'))

    // Kill all ScrollTriggers
    ScrollTrigger.getAll().forEach((trigger) => trigger.kill())

    // Remove ALL SVG decoration elements created by sct_text_decoration_svg.js
    // DON'T remove the .sct_text_decoration_word spans - those are the target elements!
    const svgPatterns = [
      'svg[id^="text-border-line-"]',
      'svg[id^="text-border-ellipse-"]',
      'svg[id^="text-border-rectangle-"]',
      'svg[id^="highlight-"]',
      'svg[id^="underline-"]'
    ];

    let totalRemoved = 0;
    svgPatterns.forEach(pattern => {
      const svgs = root.querySelectorAll(pattern);
      svgs.forEach(svg => svg.remove());
      totalRemoved += svgs.length;
    });
    console.log(`Removed ${totalRemoved} SVG decoration elements`);

    // BARBA (Claude): the SVGs live on <body> (outside the container), so root.querySelectorAll above
    // can't find them. This removes every SVG the barba helper created + its resize listeners.
    cleanupTextDecorations()


    // Clean up SplitText instances AFTER restoring DOM
    cleanupSplitText()

    // Restore original innerHTML for banner text elements
    const ux_nav_link_home_el = root.querySelector('#ux_nav_link_home');
    const ux_nav_link_menu_el = root.querySelector('#ux_nav_link_menu');

    if (ux_nav_link_home_el && originalContent['ux_nav_link_home']) {
      ux_nav_link_home_el.innerHTML = originalContent['ux_nav_link_home'];
    }
    if (ux_nav_link_menu_el && originalContent['ux_nav_link_menu']) {
      ux_nav_link_menu_el.innerHTML = originalContent['ux_nav_link_menu'];
    }

    // Explicitly reset image transforms that might be stuck
    gsap.set(inRoot([
      '.ux_home_v2_cs_card_image_wrapper',
      '.ux_home_v2_cs_card_image',
      '.ux_home_cs_image_hult',
      '.ux_home_cs_image_hult_img',
      '.ux_home_v2_cs_card_image_wrapper.video',
      '.ux_home_cs_image_slot',
      '.ux_home_cs_card_image_wrapper_v3',
      '.ux_home_cs_image'
    ]), {
      xPercent: 0,
      x: 0,
      y: 0,
      scale: 1,
      opacity: 1,
      borderRadius: ''
    })

    // Clear ALL GSAP properties to ensure clean slate
    // IMPORTANT: Clear banner text elements first before other cleanup
    const ux_nav_link_home = root.querySelector('#ux_nav_link_home');
    const ux_nav_link_menu = root.querySelector('#ux_nav_link_menu');

    if (ux_nav_link_home) {
      gsap.set(ux_nav_link_home, { clearProps: "all" });
    }
    if (ux_nav_link_menu) {
      gsap.set(ux_nav_link_menu, { clearProps: "all" });
    }

    gsap.set(inRoot([
      '.ap_grid_container.ux_home_cs',
      '.ux_home_cs_image_hult',
      '.ux_home_cs_image_hult_img',
      '.ux_home_cs_image_start',
      '.ux_home_cs_image_wrapper',
      '.split-line',
      '.split-line-container',
      '.sc_1_card_text_link_container_2',
      '.sc_1_card_text_header',
      '.ux_card_company_name_text',
      '.building_icon_svg',
      '.ux_btn_parent',
      '.sc_1_card_text_subheader',
      '.ux_home_v2_cs_card_image_wrapper',
      '.ux_home_v2_cs_card_image',
      '.ux_home_v2_cs_card_image_wrapper.video',
      '.ux_home_cs_image_slot',
      '.sj_banner_4_header_text',
      '.sj_banner_4_subheader_text',
      '.ap_grid_container.ux_home_swiper_js',
      '.sct_text_decoration_word',
      '.ux_home_cs_card_image_wrapper_v3',
      '.ux_home_cs_image',
    ]), {
      clearProps: "all"
    })

    // Force a reflow to ensure DOM is properly updated
    document.body.offsetHeight

    // Refresh ScrollTrigger to recalculate positions
    ScrollTrigger.refresh()

    console.log('=== END KILL ALL DEBUG ===\n')
  }

  // PART B: resize re-init = cleanup + init again on the same container
  function killAll() {
    cleanup()
    gsap.delayedCall(0.1, () => {
      console.log('🔄 Reinitializing after resize...')
      init(root)
      gsap.delayedCall(0.1, () => ScrollTrigger.refresh())
    })
  }

  // This bit of code from stackoverflow is going to help us when resizing
  function debounce(func) {
    var timer;
    return function (event) {
      if (timer) clearTimeout(timer)
      timer = setTimeout(func, 300, event)
    }
  }

  // Track viewport state to detect mobile/desktop transitions
  let wasMobile = window.innerWidth <= 768;
  let initialLoadComplete = false;

  // Track orientation to detect rotation changes
  let wasPortrait = window.matchMedia('(orientation: portrait)').matches;

  // Add resize listener with debounce - but avoid triggering on mobile scroll
  const onWindowResize = debounce(function () {
    // Ignore resize events during initial page load
    if (!initialLoadComplete) {
      console.log("🚫 Ignoring resize during initial page load");
      return;
    }

    const currentWidth = window.innerWidth;
    const isMobile = currentWidth <= 768;
    const isPortrait = window.matchMedia('(orientation: portrait)').matches;
    const orientationChanged = wasPortrait !== isPortrait;

    // Skip resize handling ONLY if we're mobile AND were already mobile AND orientation hasn't changed
    // This prevents scroll-induced refreshes on mobile while still handling:
    // 1. mobile↔desktop transitions
    // 2. orientation changes (portrait↔landscape)
    if (isMobile && wasMobile && !orientationChanged) {
      console.log("📱 Mobile resize ignored - preventing scroll interference");
      return;
    }

    if (orientationChanged) {
      console.log(`🔄 Orientation changed - ${wasPortrait ? 'portrait' : 'landscape'} → ${isPortrait ? 'portrait' : 'landscape'} - reinitializing`);
      wasPortrait = isPortrait;
    } else {
      console.log(`🔄 Resize detected - ${wasMobile ? 'mobile' : 'desktop'} → ${isMobile ? 'mobile' : 'desktop'} - reinitializing`);
    }

    wasMobile = isMobile;
    killAll();
  })

  // STEP 2 (Claude): initializeOnce() and its DOMContentLoaded listener used to be here.
  // Both were removed because Barba's hooks in ux_home_v4.js now decide when init() runs.

  // STEP 4 (Claude): destroy() is what ux_home_v4.js calls when you LEAVE the home page.
  // PART B: stop listening for resize, block resize re-inits, and undo the page's
  // animations (cleanup() is killAll() without the re-init).
  function destroy() {
    console.log('ux_page_home_v1 destroy() called');
    window.removeEventListener('resize', onWindowResize)
    initialLoadComplete = false
    cleanup()
  }

  // STEP 4 (Claude): instead of running anything, this outer function now just hands
  // back the two functions that ux_home_v4.js needs. init and destroy are defined
  // inside this function, so returning them is how code outside can reach them.
  return { init, destroy };
}

// STEP 2 (Claude): the body-class self-start check was removed. Barba never swaps <body>,
// so ux_home_v4.js uses data-barba-namespace="home" to decide when to run this file.

// STEP 4 (Claude): run the outer function ONCE, when this file is imported.
// That sets up all the inner functions and gives us back { init, destroy }.
// Nothing animates yet: animations only start when someone calls home.init(container).
const home = ux_page_home_v1()

// STEP 4 (Claude): this is what `import home from './pages/home.js'` gives you in ux_home_v4.js.
//   home.init(container) -> run the homepage animations inside that Barba container
//   home.destroy()       -> clean them up when leaving the home page
export default home
