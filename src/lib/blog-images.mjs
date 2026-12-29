import archive from '../data/blog-images.json' with { type: 'json' };

// 旧博客既有 Markdown 图片，也有内嵌 HTML。只替换已归档的图片地址，保留原文和链接。
export function restoreBlogImages(html) {
  return html.replace(/(<img\b[^>]*?\ssrc=")(https?:\/\/[^"]+)"/gi, (tag, prefix, url) => {
    const file = archive[url];
    return file ? `${prefix}/media/blog/archive/${file}"` : tag;
  });
}
