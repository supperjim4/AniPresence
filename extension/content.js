
"use strict";

// ========== Setup ==========
const currentHost = window.location.hostname.replace("www.", "");
const SITE = SITE_CONFIGS[currentHost];

// ========== State ==========
let isWatching = false;
let iframeVideoData = null;

function handleVideoData(message) {
    if (message.type === "video_data") {
        iframeVideoData = message;
    }
}

chrome.runtime.onMessage.addListener(handleVideoData);

// ========== URL Helpers ==========
function pathMatches(pathIncludes) {
    if (!pathIncludes)
        return false;

    if (Array.isArray(pathIncludes)) {
        return pathIncludes.some(function (p) {
            return window.location.href.includes(p);
        });
    }

    return window.location.href.includes(pathIncludes);
}

// ========== Cover Image Helpers ==========
function getMetaCover() {
    const meta = document.querySelector("meta[property='og:image']") ||
        document.querySelector("meta[name='og:image']") ||
        document.querySelector("meta[name='twitter:image']");

    return meta ? meta.content || meta.getAttribute("content") || "" : "";
}

function getCoverUrl(el) {
    if (!el)
        return getMetaCover();

    if (el.tagName === "IMG")
        return el.src || getMetaCover();

    const bgImage = el.style && el.style.backgroundImage;

    if (bgImage && bgImage !== "none") {
        const match = bgImage.match(/url\((?:['"]?)(.*?)(?:['"]?)\)/);
        if (match)
            return match[1];
    }

    const nestedImg = el.querySelector("img");

    if (nestedImg)
        return nestedImg.src || getMetaCover();

    return el.getAttribute("src") || getMetaCover();
}

// ========== Miruro 2.0 Poster Cache ==========
// Info and watch URLs share the same anime identifier.

function miruroAnimeKey() {
    if (SITE !== MIRURO_CONFIG)
        return "";

    const match = location.pathname.match(
        /^\/(?:info|watch)\/([^/]+)/i
    );

    return match
        ? `miruro-poster:${currentHost}:${match[1]}`
        : "";
}

let cachedMiruroPoster = "";
let cachedMiruroKey = "";

function validPosterUrl(url) {
    try {
        const parsed = new URL(url, location.href);

        return parsed.protocol === "https:" &&
            [
                "image.tmdb.org",
                "artworks.thetvdb.com",
                "s4.anilist.co"
            ].includes(parsed.hostname);
    }
    catch (_) {
        return false;
    }
}

function findMiruroPoster() {
    // Prefer poster artwork from the anime info page.
    const candidates = [
        ...document.querySelectorAll(
            'img[alt="Posters artwork"]'
        )
    ];

    const loaded = candidates.find(img =>
        img.naturalWidth > 0 &&
        img.naturalHeight > img.naturalWidth &&
        validPosterUrl(img.currentSrc || img.src)
    );

    if (loaded)
        return loaded.currentSrc || loaded.src;

    // Fallback for portrait artwork on watch pages.
    const onWatchPage = /^\/watch\//i.test(
        location.pathname
    );

    if (onWatchPage) {
        const poster = [
            ...document.querySelectorAll("img")
        ].find(img => {
            const url = img.currentSrc || img.src;

            return validPosterUrl(url) &&
                !/^Ep\s*\d+$/i.test(img.alt || "") &&
                img.naturalWidth > 0 &&
                img.naturalHeight > img.naturalWidth;
        });

        if (poster)
            return poster.currentSrc || poster.src;
    }

    return "";
}

function initializeMiruroPoster() {
    const key = miruroAnimeKey();

    if (!key)
        return;

    cachedMiruroKey = key;

    chrome.storage.local.get(key, result => {
        if (
            cachedMiruroKey === key &&
            validPosterUrl(result[key] || "")
        ) {
            cachedMiruroPoster = result[key];
        }
    });

    const capture = () => {
        const poster = findMiruroPoster();

        if (poster) {
            cachedMiruroPoster = poster;

            chrome.storage.local.set({
                [key]: poster
            });
        }
    };

    capture();

    // Wait for dynamically loaded poster images.
    setTimeout(capture, 2000);
    setTimeout(capture, 6000);
}

// ========== Scraper ==========
function scrapeData() {
    if (!SITE)
        return null;

    if (!pathMatches(SITE.watchPathIncludes))
        return null;

    const selectors = SITE.selectors;

    const animeTitleEl = selectors.animeTitle
        ? document.querySelector(selectors.animeTitle)
        : null;

    // ========== Miruro Anime Title Fix ==========
    let fallbackAnimeTitle = "";

    if (SITE === MIRURO_CONFIG) {
        const pageTitle = document.title.trim();

        if (
            /^Watch\s+/i.test(pageTitle) &&
            /\s*[•·|\-]\s*Miruro\s*$/i.test(pageTitle)
        ) {
            fallbackAnimeTitle = pageTitle
                .replace(/^Watch\s+/i, "")
                .replace(/\s*[•·|\-]\s*Miruro\s*$/i, "")
                .trim();
        }
    }

    const titleEl = document.querySelector(
        selectors.episodeTitle
    );

    const numberEl = document.querySelector(
        selectors.episodeNum
    );

    const coverEl = document.querySelector(
        selectors.cover
    );

    const videoEl = document.querySelector(
        selectors.video
    );

    const miruroCover = SITE === MIRURO_CONFIG
        ? (findMiruroPoster() || cachedMiruroPoster)
        : "";

    // ========== Playback ==========
    let currentTime, duration, isPaused;

    if (videoEl) {
        currentTime = videoEl.currentTime != null
            ? formatTime(videoEl.currentTime)
            : "";

        duration = videoEl.duration
            ? formatTime(videoEl.duration)
            : "";

        isPaused = videoEl.paused;
    }
    else if (iframeVideoData) {
        currentTime = iframeVideoData.currentTime;
        duration = iframeVideoData.duration;
        isPaused = iframeVideoData.paused;
    }
    else {
        currentTime = "";
        duration = "";
        isPaused = true;
    }

    // ========== Miruro Episode Number Fix ==========
    const urlEpisode = new URLSearchParams(
        window.location.search
    ).get("ep");

    const rawEpisodeValue = (
        SITE === MIRURO_CONFIG && urlEpisode
            ? urlEpisode
            : numberEl
                ? numberEl.textContent
                : titleEl
                    ? titleEl.textContent
                    : ""
    );

    // ========== Return Anime Data ==========
    return {
        anime_title: animeTitleEl &&
            animeTitleEl.textContent.trim()
            ? (SITE.parseAnimeTitle
                ? SITE.parseAnimeTitle(
                    animeTitleEl.textContent
                )
                : animeTitleEl.textContent.trim())
            : fallbackAnimeTitle,

        episode_title: titleEl
            ? (SITE.parseEpisodeTitle
                ? SITE.parseEpisodeTitle(
                    titleEl.textContent
                )
                : titleEl.textContent.trim())
            : "",

        episode: SITE === MIRURO_CONFIG && urlEpisode
            ? urlEpisode
            : SITE.parseEpisodeNumber
                ? SITE.parseEpisodeNumber(
                    rawEpisodeValue
                )
                : (rawEpisodeValue
                    ? rawEpisodeValue.trim()
                    : ""),

        current_time: currentTime,
        duration: duration,

        cover: miruroCover || (
            SITE.parseCoverUrl
                ? SITE.parseCoverUrl(
                    getCoverUrl(coverEl)
                )
                : getCoverUrl(coverEl)
        ),

        paused: isPaused,
    };
}

// ========== Communication with Python ==========
function bgFetch(url, method, body = null) {
    return new Promise(function (resolve) {
        chrome.runtime.sendMessage({
            type: "fetch",
            url: url,
            method: method,
            headers: {
                "Content-Type": "application/json"
            },
            body: body,
        }, resolve);
    });
}

async function sendData(data) {
    await bgFetch(
        `${LOCAL_URL}/watching`,
        "POST",
        data
    );
}

function sendStop() {
    bgFetch(
        `${LOCAL_URL}/stopped`,
        "POST"
    );
}

// ========== Main Loop ==========
async function tick() {
    const data = scrapeData();

    if (data) {
        await sendData(data);
        isWatching = true;
    }
    else if (isWatching) {
        sendStop();
        isWatching = false;
    }
}

function startScraping() {
    tick();
    setInterval(tick, 15000);
}

// ========== Page Ready ==========
function waitForPageReady(callback) {
    if (
        document.readyState === "complete" ||
        document.readyState === "interactive"
    ) {
        callback();
    }
    else {
        window.addEventListener(
            "DOMContentLoaded",
            callback
        );
    }
}

function onPageReady() {
    if (!SITE)
        return;

    if (SITE === MIRURO_CONFIG)
        initializeMiruroPoster();

    setTimeout(startScraping, 1000);
}

waitForPageReady(onPageReady);
