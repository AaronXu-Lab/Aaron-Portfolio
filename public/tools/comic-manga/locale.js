// Set the install name before Safari discovers the manifest.
{
  const zh = navigator.language.toLowerCase().startsWith('zh');
  document.documentElement.lang = zh ? 'zh-CN' : 'en';
  document.title = zh ? '漫漫书架' : 'Comic&Manga';
  const title = document.createElement('meta');
  title.name = 'apple-mobile-web-app-title';
  title.content = document.title;
  document.head.append(title);
  document.querySelector('link[rel=manifest]').href = zh ? './manifest.webmanifest' : './en.webmanifest';
}
