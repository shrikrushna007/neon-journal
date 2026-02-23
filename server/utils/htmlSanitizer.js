const sanitizeHtml = require('sanitize-html');

const SANITIZE_OPTIONS = {
    allowedTags: [
        'p', 'br', 'strong', 'em', 'u', 's', 'blockquote', 'code', 'pre',
        'ul', 'ol', 'li',
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        'a', 'img'
    ],
    allowedAttributes: {
        a: ['href', 'name', 'target', 'rel'],
        img: ['src', 'alt', 'title', 'width', 'height']
    },
    allowedSchemes: ['http', 'https', 'mailto', 'data'],
    allowedSchemesByTag: {
        img: ['http', 'https', 'data']
    },
    transformTags: {
        a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer', target: '_blank' })
    }
};

function sanitizeRichHtml(input) {
    return sanitizeHtml(String(input || ''), SANITIZE_OPTIONS);
}

module.exports = { sanitizeRichHtml };
