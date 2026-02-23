const fs = require('fs');
const path = 'c:/Users/18pos/Desktop/capstone-blog/client/src/components/common/Articles.jsx';
let code = fs.readFileSync(path, 'utf8');

const regex = /function renderArticleCard\(articleObj\) \{[\s\S]*?(?=\n  return \(\n    <div className="container)/;
const match = code.match(regex);
if (!match) {
    console.log("Could not find function block");
    process.exit(1);
}

const originalFuncStr = match[0];
// We need to match till the end of the function. The function renderArticleCard ends just before the main component return statement.

const newFunc = `function renderArticleCard(articleObj) {
  const isBookmarked = bookmarkedIds.has(String(articleObj.articleId))
  const authorImage = String(articleObj?.authorData?.profileImageUrl || '').trim()
  const authorName = articleObj?.authorData?.nameOfAuthor || 'Author'
  const authorEmail = articleObj?.authorData?.email || ''
  return (
    <div className='col' key={articleObj.articleId}>
      <div
        className="card h-100 article-card shadow-sm border-0 rounded-4 overflow-hidden position-relative" style={{ background: "var(--surface)", cursor: "pointer", transition: "all 0.3s ease" }}
        onClick={() => gotoArticleById(articleObj)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            gotoArticleById(articleObj)
          }
        }}
        role="button"
        tabIndex={0}
        aria-label={\`Open article \${articleObj.title}\`}
      >
        {articleObj.coverImageUrl && (
          <div className="article-card-media" style={{ height: "200px", overflow: "hidden" }}>
            <img
              src={resolveMediaUrl(articleObj.coverImageUrl)}
              className="card-img-top w-100 h-100 object-fit-cover"
              alt={articleObj.title}
            />
          </div>
        )}
        <div className="card-body d-flex flex-column p-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <span className="badge bg-primary bg-opacity-10 text-primary rounded-pill px-3 py-2 text-uppercase fw-bold" style={{ fontSize: "0.7rem", letterSpacing: "0.05em" }}>
              {articleObj.category || 'General'}
            </span>
            <div className="d-flex align-items-center gap-2">
              {authorImage ? (
                <img src={authorImage} width='32px' height='32px' className='rounded-circle object-fit-cover shadow-sm' alt={authorName} />
              ) : (
                <div className="rounded-circle bg-light d-flex justify-content-center align-items-center text-primary fw-bold shadow-sm" style={{ width: '32px', height: '32px', fontSize: '14px' }}>
                  {getAuthorInitial(articleObj)}
                </div>
              )}
              <div className="d-flex flex-column">
                <span className="fw-bold mb-0 text-dark" style={{ fontSize: "0.85rem" }}>{authorName.split(' ')[0]}</span>
              </div>
            </div>
          </div>
          
          <h5 className='card-title fw-bold mb-2 text-dark fs-5' style={{ lineHeight: "1.4" }}>{articleObj.title}</h5>
          <p className='card-text text-muted small mb-3 flex-grow-1'>
            {stripHtml(articleObj.content).slice(0, 110)}...
          </p>
          
          {renderTags(articleObj.tags)}
          
          <div className="d-flex flex-wrap gap-2 mt-auto pt-3 border-top border-light">
            <button
              type="button"
              className="btn btn-light btn-sm rounded-pill text-muted fw-bold px-3 d-flex align-items-center gap-2 shadow-sm border"
              onClick={(e) => { e.stopPropagation(); reactToArticle(articleObj.articleId, 'like') }}
            >
              <FaThumbsUp className={articleObj.likes?.includes(currentUser?.email) ? "text-primary" : ""} /> {articleObj.likes?.length || 0}
            </button>
            <button
              type="button"
              className="btn btn-light btn-sm rounded-pill text-muted fw-bold px-3 d-flex align-items-center gap-2 shadow-sm border"
              onClick={(e) => { e.stopPropagation(); reactToArticle(articleObj.articleId, 'dislike') }}
            >
              <FaThumbsDown className={articleObj.dislikes?.includes(currentUser?.email) ? "text-danger" : ""} /> {articleObj.dislikes?.length || 0}
            </button>
            <button
              type="button"
              className="btn btn-light btn-sm rounded-pill text-muted fw-bold px-3 d-flex align-items-center gap-2 shadow-sm border ms-auto"
              onClick={(e) => { e.stopPropagation(); toggleBookmark(articleObj.articleId) }}
              title={isBookmarked ? 'Remove bookmark' : 'Add bookmark'}
            >
              {isBookmarked ? <FaBookmark className="text-warning" /> : <FaRegBookmark />}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
`;

code = code.replace(originalFuncStr, newFunc);
fs.writeFileSync(path, code);
console.log("Success");
