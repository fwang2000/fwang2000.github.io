// Blog post subpage: reads ?slug=, finds the post in blog/posts.json, and
// renders it (body Markdown via the global `marked`). Also wires the theme
// picker. posts.json sits beside this page's blog/post.html, so fetch is local.

import { initThemePicker } from "./theme_modifier.js";

async function loadPosts() {
    const res = await fetch("posts.json", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return Array.isArray(data.posts) ? data.posts : [];
}

function renderPost(post) {
    document.title = `${post.title} - Frank Wang`;
    document.getElementById("post-meta").innerHTML =
        `${post.date || ""} <span>/ ${post.category || ""}</span>`;
    document.getElementById("post-title").textContent = post.title || "";

    const hero = document.getElementById("post-hero");
    if (post.image) {
        hero.outerHTML = `<img class="blog-article-hero" src="${post.image}" alt="">`;
    } else {
        hero.classList.add("blog-card-image--placeholder");
        hero.innerHTML = `<span>${post.category || ""}</span>`;
        hero.hidden = false;
    }

    const body = document.getElementById("post-body");
    body.innerHTML = (typeof marked !== "undefined")
        ? marked.parse(post.body || "")
        : (post.body || "").replace(/\n/g, "<br>");
}

async function init() {
    initThemePicker();
    const slug = new URLSearchParams(location.search).get("slug");
    try {
        const posts = await loadPosts();
        const post = posts.find((p) => p.slug === slug);
        document.getElementById("post-title").textContent =
            post ? "" : "Post not found";
        if (post) renderPost(post);
    } catch (err) {
        console.error("Failed to load post:", err);
        document.getElementById("post-title").textContent = "Could not load post";
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
