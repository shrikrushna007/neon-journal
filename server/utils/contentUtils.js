function stripHtml(input) {
    return String(input || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function extractTags(text) {
    const matches = String(text || '').match(/#([a-zA-Z0-9_]+)/g) || [];
    return [...new Set(matches.map((tag) => tag.slice(1).toLowerCase()))];
}

function extractMentions(text) {
    const matches = String(text || '').match(/@([a-zA-Z0-9_.+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g) || [];
    return [...new Set(matches.map((item) => item.slice(1).toLowerCase()))];
}

function estimateReadMinutesFromHtml(html) {
    const plain = stripHtml(html);
    const words = plain ? plain.split(/\s+/).length : 0;
    const minutes = Math.max(1, Math.ceil(words / 200));
    return minutes;
}

module.exports = {
    stripHtml,
    extractTags,
    extractMentions,
    estimateReadMinutesFromHtml
};
