/** UX Case Study js 
 * resizing works.
 * 
 * text change to deploy again.
*/

import '../../src/styles/style.css';
// GO LIVE FIX (Claude): use the bundled GSAP + plugins, not Webflow's global copies.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

// Register ALL plugins in one place to avoid conflicts
// Make sure these are registered before importing other modules
if (typeof gsap !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
  // gsap.registerPlugin(GSDevTools);
  gsap.registerPlugin(SplitText);
  console.log("GSAP plugins registered", ScrollTrigger);
}


// import ux_footer from './ux_footer.js';
// let footerModule = null;

// BARBA (Claude): use the Barba-safe copy. It scopes word lookups to the container,
// removes its own SVGs + resize listeners, and does NOT auto-run on import.
// Was: import sct_text_decoration_svg from '../sct_text_decoration_svg.js';
import sct_text_decoration_svg, { cleanupTextDecorations, refreshTextDecorations } from '../sct_text_decoration_svg_barba.js'; // IMAGE LOAD (Claude): added refreshTextDecorations

import imagesLoaded from 'imagesloaded';

console.log('ux_case_study.js is working');


function ux_case_study() {

  // Store animations and SplitText instances
  let animations = {};
  let splitInstances = [];

  // Store original text content
  let originalContent = {};

  let root = document

  // Function to check and wait for video metadata to load
  const checkVideosLoaded = () => {
    return new Promise((resolve) => {
      const firstVideo = root.querySelector('#first_video');
      const otherVideos = Array.from(root.querySelectorAll('video')).filter(v => v.id !== 'first_video');

      console.log(`📹 First video found: ${!!firstVideo}`);
      console.log(`📹 Other videos found: ${otherVideos.length}`);

      if (!firstVideo && otherVideos.length === 0) {
        console.log('✅ No videos on page');
        resolve();
        return;
      }

      let firstVideoReady = !firstVideo;
      let otherVideosReady = otherVideos.length === 0;

      const checkAllReady = () => {
        if (firstVideoReady && otherVideosReady) {
          console.log('✅ All videos loaded');
          resolve();
        }
      };

      // Handle first video - wait for it to have enough data to play
      if (firstVideo) {
        const onFirstVideoReady = () => {
          console.log(`✅ First video ready to play - ID: ${firstVideo.id}, Dimensions: ${firstVideo.videoWidth}x${firstVideo.videoHeight}`);
          firstVideoReady = true;
          checkAllReady();
        };

        // Check if video already has enough data (readyState >= 3 means HAVE_FUTURE_DATA)
        if (firstVideo.readyState >= 3) {
          onFirstVideoReady();
        } else {
          // Wait for canplaythrough event which fires when video can play to the end
          firstVideo.addEventListener('canplaythrough', onFirstVideoReady, { once: true });

          // Force load if not already loading
          if (firstVideo.readyState === 0) {
            firstVideo.load();
          }
        }
      }

      // Handle other videos - just wait for metadata
      if (otherVideos.length > 0) {
        let loadedCount = 0;

        const onOtherVideoReady = (video, index) => {
          loadedCount++;
          console.log(`✅ Video ${index + 1}/${otherVideos.length} metadata ready - ID: ${video.id || 'no-id'}`);

          if (loadedCount === otherVideos.length) {
            console.log('✅ All other videos metadata loaded');
            otherVideosReady = true;
            checkAllReady();
          }
        };

        otherVideos.forEach((video, index) => {
          // Check if metadata already loaded (readyState >= 1 means HAVE_METADATA)
          if (video.readyState >= 1) {
            onOtherVideoReady(video, index);
          } else {
            // Wait for loadedmetadata event
            video.addEventListener('loadedmetadata', () => onOtherVideoReady(video, index), { once: true });

            // Force load metadata if not already loading
            if (video.readyState === 0) {
              video.load();
            }
          }
        });
      }
    });
  };

  // IMAGE LOAD (Claude): images below the banner don't reserve their height before they load,
  // so each one that finishes pushes the content under it down. When that happens, move the
  // text-decoration SVGs and refresh ScrollTrigger positions. Batched so several images
  // finishing close together only trigger one refresh.
  let lateImageListeners = []
  let lateImageRefreshTimer = null

  function onLateImageLoad() {
    clearTimeout(lateImageRefreshTimer)
    lateImageRefreshTimer = setTimeout(() => {
      refreshTextDecorations()
      ScrollTrigger.refresh()
    }, 150)
  }

  function watchLateImages() {
    root.querySelectorAll('img').forEach((img) => {
      if (img.complete) return
      img.addEventListener('load', onLateImageLoad)
      lateImageListeners.push(img)
    })
  }

  function unwatchLateImages() {
    lateImageListeners.forEach((img) => img.removeEventListener('load', onLateImageLoad))
    lateImageListeners = []
    clearTimeout(lateImageRefreshTimer)
  }

  // Main initialization function
  function init(container) {
    root = container || document;
    // FLASH FIX (Claude): hide the page until the intro is ready (we wait for fonts/videos/images first)
    gsap.set(root, { autoAlpha: 0 })

    // IMAGE LOAD (Claude): start listening for images that finish after the intro starts
    watchLateImages()

    window.addEventListener('resize', onWindowResize)

    console.log('ux_case_study.js init works');

    // Initialize footer module if not already
    // if (!footerModule) {
    //   footerModule = ux_footer();
    //   console.log("Footer initialized from case study page");
    // }

    // Wait for fonts, videos, and images before starting animations
    document.fonts.ready.then(() => {
      console.log('✅ Fonts loaded');

      // Check videos before images
      checkVideosLoaded().then(() => {
        console.log('✅ Videos ready');

        // Wait for images before starting animations
        // IMAGE LOAD (Claude): only wait for the banner image (about 0.8 MB) instead of every
        // image on the page (about 6.6 MB, mostly two big GIFs far down the page). The other
        // images keep loading, and watchLateImages() moves the SVGs into place as each one lands.
        const bannerImage = root.querySelector('.ux_cs_banner_image') || root
        imagesLoaded(bannerImage, { background: true }, function () {
          console.log('✅ Banner image loaded');

          // Refresh footer if available
          // if (footerModule && typeof footerModule.refresh === 'function') {
          //   footerModule.refresh();
          // }

          // Small delay to ensure layout is stable
          setTimeout(() => {
            console.log('🎬 Initializing case study animations...');

            // Initialize animation only if not already done
            if (!animations.banner) {
              cs_intro_anim();
            }

            // Setup video ScrollTriggers
            setupVideoScrollTriggers();

            // Refresh ScrollTrigger to ensure proper positioning
            setTimeout(() => {
              ScrollTrigger.refresh();
            }, 100);
          }, 50);
        });
      });
    });
  }

  // Logo to Nav animation
  function cs_intro_anim() {
    console.log("Initializing intro animation");

    // Initial visibility
    // STEP D (Claude): was gsap.from("html", { duration: 0, autoAlpha: 0 }). That only un-hid <html>
    // on first load (head CSS starts it hidden). A plain set does the same without ever touching
    // <html>'s opacity, so the column wipe (inside <html>) is never hidden.
    gsap.set("html", { autoAlpha: 1 });
    // FLASH FIX (Claude): reveal the page right as the intro starts
    gsap.set(root, { autoAlpha: 1 })

    // Create a main timeline for all animations
    let tl_banner_image = gsap.timeline();
    animations.banner = tl_banner_image;

    // Get all elements we need
    let ux_cs_banner_image_wrapper = root.querySelector(".ux_cs_banner_image_wrapper");
    let ux_cs_banner_image = root.querySelector(".ux_cs_banner_image");
    let ux_cs_banner = root.querySelector("#ux_cs_banner");
    let ux_cs_banner_text_header = root.querySelector(".ux_cs_banner_text_header");
    let ux_cs_banner_company_name_text = root.querySelector(".ux_cs_banner_company_name_text");
    let ux_cs_banner_text_trail = root.querySelectorAll(".ux_cs_banner_text_trail");
    let ux_cs_banner_text_subheader = root.querySelector(".ux_cs_banner_text_subheader");
    let ux_cs_page_body = root.querySelector(".ap_grid_container.ux_cs.body")

    // Check if elements exist before proceeding
    if (!ux_cs_banner_image_wrapper || !ux_cs_banner_image || !ux_cs_banner ||
      !ux_cs_banner_text_header || !ux_cs_banner_text_subheader) {
      console.warn("Required elements for animation not found, aborting");
      return;
    }

    // Store original content for reset
    originalContent.header = ux_cs_banner_text_header ? ux_cs_banner_text_header.innerHTML : '';
    originalContent.companyName = ux_cs_banner_company_name_text ? ux_cs_banner_company_name_text.innerHTML : '';
    originalContent.subheader = ux_cs_banner_text_subheader ? ux_cs_banner_text_subheader.innerHTML : '';
    originalContent.trail = [];
    ux_cs_banner_text_trail.forEach((trail, i) => {
      originalContent.trail[i] = trail.innerHTML;
    });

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
      `;
      document.head.appendChild(styleElement);
    }

    // Create SplitText instances
    let splitLines_header = new SplitText(ux_cs_banner_text_header, {
      type: "lines",
      linesClass: "split-line",
      lineThreshold: 0.5
    });
    let headerLines = splitLines_header.lines;

    let splitLines_subheader = new SplitText(ux_cs_banner_text_subheader, {
      type: "lines",
      linesClass: "split-line",
      lineThreshold: 0.5
    });
    let subheaderLines = splitLines_subheader.lines;

    let splitLines_trail = [];
    let trailLines = [];

    ux_cs_banner_text_trail.forEach(trail => {
      let split = new SplitText(trail, {
        type: "lines",
        linesClass: "split-line",
        lineThreshold: 0.5
      });
      splitLines_trail.push(split);
      trailLines.push(...split.lines);
    });

    // Store all SplitText instances for cleanup
    splitInstances = [
      splitLines_header,
      splitLines_subheader,
      ...splitLines_trail
    ];

    // Split text for highlighter elements
    let highlighterElements = root.querySelectorAll('.ux_text_highlighter_deco');
    highlighterElements.forEach(elem => {
      let split = new SplitText(elem, {
        type: "words",
      });
      splitInstances.push(split);
    });

    // Wrap all lines in container divs with overflow:hidden
    function wrapLines(lines) {
      lines.forEach(line => {
        // Create wrapper div
        const wrapper = document.createElement('div');
        wrapper.className = 'split-line-container';
        wrapper.style.overflow = 'hidden';

        // Insert wrapper before the line
        line.parentNode.insertBefore(wrapper, line);

        // Move line into wrapper
        wrapper.appendChild(line);
      });
    }

    // Apply wrappers to all text elements
    wrapLines(headerLines);
    wrapLines(subheaderLines);
    wrapLines(trailLines);

    // sct_text_decoration_svg.js - get the SVG elements array AFTER SplitText
    const sct_decoration_svg_elements = sct_text_decoration_svg(root) // BARBA (Claude): pass root so it only finds words in this page

    // Set initial state for SVG decoration elements to hide them
    gsap.set(sct_decoration_svg_elements, { opacity: 0 });

    // Set initial position for text elements
    gsap.set(headerLines, {
      y: -110
    });

    gsap.set(ux_cs_banner_company_name_text, {
      y: -110
    });

    gsap.set(subheaderLines, {
      y: 110
    });

    gsap.set(trailLines, {
      y: 110
    });

    gsap.set(ux_cs_banner, {
      // scale: 0.9, 
      // transformOrigin: "50% 50%"
    });

    gsap.set(ux_cs_banner_image_wrapper, {
      rotation: 0.1
    });

    // Build the animation timeline
    tl_banner_image
      .add('cs_tl_start')
      .fromTo(ux_cs_banner_image, {
        scale: 2
      }, {
        scale: 1,
        duration: 1
      }, 'cs_tl_start+=0')
      .to(ux_cs_banner_image_wrapper, {
        clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
        ease: "sine.out",
        duration: 1.2,
        scale: 1.05
      }, 'cs_tl_start+=0')
      // Start scaling the image wrapper back to 1
      .to(ux_cs_banner_image_wrapper, {
        scale: 1,
        duration: 2,
        ease: "sine.out"
      }, 'cs_tl_start+=1') // Start earlier at 1.2s instead of 1.6s
      // Animate header lines
      .to(headerLines, {
        y: 0,
        duration: 0.9,
        stagger: 0.1,
        ease: "sine.out"
      }, 'cs_tl_start+=0.6')
      // Animate header lines
      .to(ux_cs_banner_company_name_text, {
        y: 0,
        duration: 0.9,
        stagger: 0.1,
        ease: "sine.out"
      }, 'cs_tl_start+=0.4')
      // Animate trail lines
      .to(trailLines, {
        y: 0,
        duration: 0.9,
        // stagger: 0.1,
        ease: "sine.out"
      }, 'cs_tl_start+=0.8') // Start slightly after header lines
      // Animate subheader lines
      .to(subheaderLines, {
        y: 0,
        duration: 0.9,
        stagger: 0.1,
        ease: "sine.out"
      }, 'cs_tl_start+=1') // Same timing as trail lines


      .from(ux_cs_page_body, {
        opacity: 0,
        ease: "power1.out",
        duration: 1,
      }, 'cs_tl_start+=1.4')
      // SVG decorations fade in
      .fromTo([...sct_decoration_svg_elements],
        {
          opacity: 0,
        },
        {
          opacity: 0.7,
          duration: 1,
          ease: 'power1.out'
        }, 'cs_tl_start+=1.9');

    return splitInstances;
  }

  // Video ScrollTrigger setup
  function setupVideoScrollTriggers() {
    console.log("Setting up video ScrollTriggers");

    // VIDEOS (Claude): play EVERY video in this page, not just #video / #first_video.
    // iMatrix uses ids like wb_video_1..5 (same approach as ux_case_study_website_builder.js).
    let videos = root.querySelectorAll('video');

    console.log(`Found ${videos.length} videos on page`);

    videos.forEach((video, index) => {
      ScrollTrigger.create({
        trigger: video,
        start: "top 100%",
        end: "50% top",
        // markers: true,
        onEnter: () => video.play(),
        onLeave: () => video.pause(),
        onEnterBack: () => video.play(),
        onLeaveBack: () => video.pause(),
        id: `cs-video-${video.id || index}-${index}`
      });
    });
  }

  // Advanced cleanup function based on the card stack example
  function cleanupSplitText() {
    console.log("Cleaning up SplitText instances");

    // First revert all SplitText instances
    splitInstances.forEach(instance => {
      if (instance && typeof instance.revert === 'function') {
        try {
          instance.revert();
        } catch (e) {
          console.warn("Error reverting SplitText:", e);
        }
      }
    });

    // Clear the instances array
    splitInstances = [];

    // Find and remove all split-line-container elements
    const wrappers = root.querySelectorAll('.split-line-container');
    wrappers.forEach(wrapper => {
      try {
        // Move children back to parent before removing wrapper
        while (wrapper.firstChild) {
          wrapper.parentNode.insertBefore(wrapper.firstChild, wrapper);
        }
        // Remove the wrapper
        if (wrapper.parentNode) {
          wrapper.parentNode.removeChild(wrapper);
        }
      } catch (e) {
        console.warn("Error removing wrapper:", e);
      }
    });

    // Find and remove any remaining split lines
    const lines = root.querySelectorAll('.split-line');
    lines.forEach(line => {
      try {
        // Move children back to parent before removing line
        while (line.firstChild) {
          line.parentNode.insertBefore(line.firstChild, line);
        }
        // Remove the line
        if (line.parentNode) {
          line.parentNode.removeChild(line);
        }
      } catch (e) {
        console.warn("Error removing line:", e);
      }
    });

    // Restore original content to text elements
    const header = root.querySelector(".ux_cs_banner_text_header");
    const companyName = root.querySelector(".ux_cs_banner_company_name_text");
    const subheader = root.querySelector(".ux_cs_banner_text_subheader");
    const trails = root.querySelectorAll(".ux_cs_banner_text_trail");

    if (header && originalContent.header) {
      header.innerHTML = originalContent.header;
    }

    if (companyName && originalContent.companyName) {
      companyName.innerHTML = originalContent.companyName;
    }

    if (subheader && originalContent.subheader) {
      subheader.innerHTML = originalContent.subheader;
    }

    trails.forEach((trail, i) => {
      if (trail && originalContent.trail[i]) {
        trail.innerHTML = originalContent.trail[i];
      }
    });
  }

  // Improved killAll function with proper cleanup
  function cleanup() {
    unwatchLateImages() // IMAGE LOAD (Claude)
    console.log("Killing all animations and SplitText instances");

    // CS STEP 6 (Claude): removed window.uxCaseStudyInitialized = false (flag no longer exists)

    // Kill all GSAP animations targeting specific elements
    const animatedElements = [
      "#ux_cs_banner",
      ".ux_cs_banner_text_header",
      ".ux_cs_banner_company_name_text",
      ".ux_cs_banner_text_subheader",
      ".ux_cs_banner_text_trail",
      ".ux_cs_banner_image_wrapper",
      ".ux_cs_banner_image",
      ".ap_grid_container.ux_cs.body",
      ".ux_text_highlighter_deco",
      ".sct_text_decoration_word",
      ".split-line",
      ".split-line-container"
    ];

    animatedElements.forEach(selector => {
      gsap.killTweensOf(selector);
    });

    // Kill banner timeline if it exists
    if (animations.banner) {
      animations.banner.kill();
      animations.banner.clear();
      animations.banner = null;
    }

    // Kill GSDevTools if they exist
    // if (animations.devTools) {
    //   animations.devTools.kill();
    //   animations.devTools = null;
    // }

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

    // Clean up SplitText
    cleanupSplitText();

    // Only kill ScrollTrigger instances related to case study
    ScrollTrigger.getAll().forEach(trigger => {
      // Explicitly check for the footer ID to avoid killing it
      if (trigger.vars && trigger.vars.id !== "ux_footer") {
        trigger.kill();
      }
    });

    // Pause all videos before reinitializing
    // VIDEOS (Claude): pause every video, not just #video / #first_video
    root.querySelectorAll('video').forEach(video => {
      video.pause();
    });

    // Clear properties on page's elements
    gsap.set(animatedElements.flatMap(sel => [...root.querySelectorAll(sel)]), { clearProps: "all" });

    // Force a reflow to ensure DOM is properly updated
    document.body.offsetHeight;

    // Refresh ScrollTrigger to recalculate positions
    ScrollTrigger.refresh();
  }

  // CS STEP 9: resize re-init = cleanup, then init again on the same container
  // FIX (Claude): moved out of cleanup(). Inside it, the resize handler couldn't see killAll.
  function killAll() {
    cleanup()
    gsap.delayedCall(0.5, () => {
      checkVideosLoaded().then(() => {
        imagesLoaded(root, { background: true }, () => setTimeout(() => init(root), 50))
      })
    })
  }

  // Debounce function for resize events
  function debounce(func) {
    var timer;
    return function (event) {
      if (timer) clearTimeout(timer);
      timer = setTimeout(func, 300, event);
    };
  }

  // Track viewport state to detect mobile/desktop transitions
  let wasMobile = window.innerWidth <= 768;

  // Add resize event listener with debounce
  const onWindowResize = debounce(function() {
    const currentWidth = window.innerWidth;
    const isMobile = currentWidth <= 768;

    // Skip resize handling ONLY if we're mobile AND were already mobile
    // This prevents scroll-induced refreshes on mobile while still handling mobile↔desktop transitions
    if (isMobile && wasMobile) {
      console.log("📱 Mobile resize ignored - preventing scroll interference");
      return;
    }

    console.log(`🔄 Resize detected - ${wasMobile ? 'mobile' : 'desktop'} → ${isMobile ? 'mobile' : 'desktop'} - reinitializing`);
    wasMobile = isMobile;
    killAll();
  });

  // CS STEP 11 (Claude): no init() call here anymore. ux_home_v4.js calls init(container)
  // when a page with data-barba-namespace="case-study" enters.

  // CS STEP 11 (Claude): called by ux_home_v4.js when you LEAVE the case study.
  // Stops listening for resize and undoes this page's animations.
  function destroy() {
    window.removeEventListener('resize', onWindowResize)
    cleanup()
  }

  // CS STEP 11 (Claude): hand back only what ux_home_v4.js needs.
  return { init, destroy }
}

// CS STEP 12 (Claude): the window.uxCaseStudyModule global and the DOMContentLoaded /
// body-class self-start were removed. Barba never swaps <body>, so ux_home_v4.js uses
// data-barba-namespace="case-study" to decide when to run this file.

// CS STEP 12 (Claude): run the outer function ONCE when this file is imported.
// Nothing animates yet: that only happens when ux_home_v4.js calls caseStudy.init(container).
const caseStudy = ux_case_study()

// This is what `import caseStudy from './pages/case_study.js'` gives you in ux_home_v4.js.
export default caseStudy
