// Blog index: renders the post grid from blog/posts.json (authored in the CMS).
// Cards link to the shared post template at blog/post.html?slug=<slug>.

import { initThemePicker } from "./theme_modifier.js";

async function loadPosts() {
    try {
        const res = await fetch("blog/posts.json", { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        return Array.isArray(data.posts) ? data.posts : [];
    } catch (err) {
        console.error("Failed to load posts:", err);
        return [];
    }
}

function cardImage(post) {
    if (post.image) return `<img class="blog-card-image" src="${post.image}" alt="">`;
    return `<div class="blog-card-image blog-card-image--placeholder">
                <span>${post.category || ""}</span>
            </div>`;
}

function featuredMedia(post) {
    if (post.image) return `<img src="${post.image}" alt="">`;
    return `<div class="blog-card-image--placeholder"><span>${post.category || ""}</span></div>`;
}

// Newest post as a full-width hero: photo (2fr) + details (1fr), highlighted.
function renderFeatured(post) {
    const el = document.getElementById("blog-featured");
    if (!el) return;
    el.innerHTML = `
        <a class="blog-featured" href="blog/post.html?slug=${encodeURIComponent(post.slug)}">
            <div class="blog-featured-media">${featuredMedia(post)}</div>
            <div class="blog-featured-body">
                <span class="blog-featured-badge">Latest</span>
                <p class="blog-card-meta">${post.date || ""} <span>/ ${post.category || ""}</span></p>
                <h2 class="blog-featured-title main-text-color">${post.title || ""}</h2>
                <p class="blog-featured-excerpt sub-text-color">${post.excerpt || ""}</p>
                <span class="blog-card-readmore main-text-color">Read More</span>
            </div>
        </a>`;
}

function renderGrid(posts) {
    const grid = document.getElementById("blog-grid");
    if (!grid) return;
    if (!posts.length) {
        grid.innerHTML = ""; // featured covers the newest; nothing else yet
        return;
    }
    grid.innerHTML = posts.map((post) => `
        <a class="blog-card" href="blog/post.html?slug=${encodeURIComponent(post.slug)}">
            ${cardImage(post)}
            <div class="blog-card-body">
                <p class="blog-card-meta">${post.date || ""} <span>/ ${post.category || ""}</span></p>
                <h2 class="blog-card-title main-text-color">${post.title || ""}</h2>
                <p class="blog-card-excerpt sub-text-color">${post.excerpt || ""}</p>
                <span class="blog-card-readmore main-text-color">Read More</span>
            </div>
        </a>`).join("");
}

const MONTHS = ["january", "february", "march", "april", "may", "june",
    "july", "august", "september", "october", "november", "december"];

// Parse the CMS "DD MMMM YYYY" date to a sortable timestamp (0 if unparseable).
function postTime(post) {
    const parts = String(post.date || "").trim().split(/\s+/);
    if (parts.length === 3) {
        const day = parseInt(parts[0], 10);
        const month = MONTHS.indexOf(parts[1].toLowerCase());
        const year = parseInt(parts[2], 10);
        if (!isNaN(day) && month >= 0 && !isNaN(year)) {
            return new Date(year, month, day).getTime();
        }
    }
    const fallback = Date.parse(post.date);
    return isNaN(fallback) ? 0 : fallback;
}

async function init() {
    initThemePicker();
    const posts = await loadPosts();
    posts.sort((a, b) => postTime(b) - postTime(a)); // most recent first
    if (!posts.length) {
        const grid = document.getElementById("blog-grid");
        if (grid) grid.innerHTML = `<p class="sub-text-color">No posts yet.</p>`;
        return;
    }
    renderFeatured(posts[0]);      // newest = hero
    renderGrid(posts.slice(1));    // the rest = 3-up grid
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
