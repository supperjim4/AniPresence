
"use strict";

// ========== Miruro Config ==========
const MIRURO_CONFIG = {
    watchPathIncludes: "/watch",
    selectors: {
        animeTitle: ".anime-title",
        episodeTitle: ".ep-title",
        episodeNum: ".ep-number",
        cover: "img[style*='view-transition-name: poster']",
        video: "video",
    },
    parseEpisodeTitle: function (raw) {
        return raw.includes("· ")
            ? raw.split("· ")[1].trim()
            : raw.trim();
    },
};

// ========== Animetsu Config ==========
const ANIMETSU_CONFIG = {
    watchPathIncludes: ["/watch"],
    selectors: {
        animeTitle: "div[class*=\"-tracking-\\[0.02rem\\]\"]",
        episodeTitle: "h1.text-lg",
        episodeNum: "button.ml-auto.select-none",
        cover: "div.aspect-video img",
        video: "video",
    },
    parseEpisodeNumber: function (raw) {
        if (!raw)
            return "";

        const match = raw.match(/(ep)\s*([0-9]+)/i);

        return match ? match[2].trim() : "";
    },
};

// ========== Site Configs ==========
const SITE_CONFIGS = {
    "miruro.cx": MIRURO_CONFIG,
    "miruro.pw": MIRURO_CONFIG,
    "miruro.ws": MIRURO_CONFIG,
    "miruro.to": MIRURO_CONFIG,
    "miruro.tv": MIRURO_CONFIG,
    "miruro.bz": MIRURO_CONFIG,
    "miruro.ru": MIRURO_CONFIG,

    "animetsu.net": ANIMETSU_CONFIG,
    "animetsu.cc": ANIMETSU_CONFIG,
    "animetsu.bz": ANIMETSU_CONFIG,
    "animetsu.live": ANIMETSU_CONFIG,

    "crunchyroll.com": {
        watchPathIncludes: ["/watch", "/episode-"],
        selectors: {
            animeTitle: "[data-t='show-title-link'] h4",
            episodeTitle: "h1.title",
            episodeNum: "h1.title",
            cover: ".bitmovinplayer-poster",
            video: "video",
        },
        parseEpisodeTitle: function (raw) {
            return raw.includes(" - ")
                ? raw.split(" - ")[1].trim()
                : raw.trim();
        },
        parseEpisodeNumber: function (raw) {
            if (!raw)
                return "";

            const match =
                raw.trim().match(
                    /^(?:E|Ep(?:isode)?)[\s:]*([0-9]+)/i
                ) ||
                raw.trim().match(/^([0-9]+)/);

            return match ? match[1].trim() : "";
        },
        parseAnimeTitle: function (raw) {
            const base = raw.trim();

            const og = document.querySelector(
                "meta[property='og:title']"
            );

            const match = og
                ? (og.getAttribute("content") || "")
                    .match(/Season\s+(\d+)/i)
                : null;

            const season = match
                ? Number(match[1])
                : 1;

            return season >= 2
                ? `${base} Season ${season}`
                : base;
        },
    },

    "animepahe.pw": {
        watchPathIncludes: ["/play"],
        selectors: {
            animeTitle: "h1 a",
            episodeTitle: null,
            episodeNum: "#episodeMenu",
            cover: ".anime-poster img",
            video: "video",
        },
        parseEpisodeNumber: function (raw) {
            if (!raw)
                return "";

            const match =
                raw.trim().match(
                    /^(?:E|Ep(?:isode)?)[\s:]*([0-9]+)/i
                ) ||
                raw.trim().match(/^([0-9]+)/);

            return match ? match[1].trim() : "";
        },
        parseCoverUrl: function (url) {
            return url.replace(".th.jpg", ".jpg");
        },
    },
};
