// 用作 iOS 快捷指令的「在网页上运行 JavaScript」动作。仅提取当前可见文章中的文字。
const root = document.querySelector('article') || document.querySelector('main')
const title = root?.querySelector('h1')?.innerText || document.title
const blocks = []
for (const el of root?.querySelectorAll('h1,h2,h3,h4,p,li,blockquote,pre') || []) {
  if (!el.getClientRects().length || el.parentElement.closest('li,blockquote,pre,aside,footer,nav')) continue
  const text = el.innerText.trim()
  if (!text || text === title) continue
  const tag = el.localName
  const kind = tag.startsWith('h') ? 'heading' :
    ({li:'list',blockquote:'quote',pre:'code'}[tag] || 'paragraph')
  blocks.push({kind,text:tag==='li'?'• '+text:text})
}
completion(JSON.stringify({title,url:location.href,author:document.querySelector('meta[name="author"]')?.content,blocks}))
