import React from 'react';

function Footer() {
  return (
    <footer className="mt-5 py-5 text-center" style={{ borderTop: "1px solid var(--line)", background: "var(--surface)", backdropFilter: "blur(20px)" }}>
      <div className="container d-flex flex-column align-items-center">
        <h3 className="footer-title fw-bold mb-2" style={{ fontFamily: "Outfit, sans-serif", fontSize: "1.8rem" }}>
          Neon Journal
        </h3>
        <p className="text-muted mb-4" style={{ maxWidth: "400px", fontSize: "0.95rem" }}>
          Write ideas. Publish signals. Share the future. A premium blog platform.
        </p>
        <p className="small text-muted mb-0" style={{ letterSpacing: "0.05em" }}>
          © {new Date().getFullYear()} Shrikrushna Portfolio. All Rights Reserved.
        </p>
      </div>
    </footer>
  )
}

export default Footer
