import { useEffect, useRef } from 'react'

function RichTextEditor({ value, onChange, placeholder = 'Write here...' }) {
  const editorRef = useRef(null)
  const lastHtmlRef = useRef('')

  const applyCommand = (command, commandValue = null) => {
    if (!editorRef.current) return
    editorRef.current.focus()
    document.execCommand(command, false, commandValue)
    onChange(editorRef.current.innerHTML)
  }

  const addLink = () => {
    const url = window.prompt('Enter URL')
    if (!url) return
    applyCommand('createLink', url)
  }

  const handlePaste = (e) => {
    e.preventDefault()
    const text = e.clipboardData?.getData('text/plain') || ''
    document.execCommand('insertText', false, text)
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML)
    }
  }

  useEffect(() => {
    if (!editorRef.current) return
    const incoming = value || ''
    if (incoming !== lastHtmlRef.current && editorRef.current.innerHTML !== incoming) {
      editorRef.current.innerHTML = incoming
      lastHtmlRef.current = incoming
    }
  }, [value])

  const handleInput = (e) => {
    const html = e.currentTarget.innerHTML
    lastHtmlRef.current = html
    onChange(html)
  }

  return (
    <div className="rich-editor-shell">
      <div className="rich-toolbar">
        <button type="button" onClick={() => applyCommand('bold')}>B</button>
        <button type="button" onClick={() => applyCommand('italic')}>I</button>
        <button type="button" onClick={() => applyCommand('insertUnorderedList')}>UL</button>
        <button type="button" onClick={() => applyCommand('insertOrderedList')}>OL</button>
        <button type="button" onClick={() => applyCommand('formatBlock', 'h2')}>H2</button>
        <button type="button" onClick={() => applyCommand('formatBlock', 'blockquote')}>Quote</button>
        <button type="button" onClick={addLink}>Link</button>
      </div>
      <div
        ref={editorRef}
        className="rich-editor"
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={handleInput}
        onPaste={handlePaste}
      />
    </div>
  )
}

export default RichTextEditor
