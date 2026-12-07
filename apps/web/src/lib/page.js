// Each page's title, description and canonical URL, set from inside the page.
import {useEffect} from 'react';

const SITE = 'https://pirento.com';

export function usePageMeta({title, description}) {
  useEffect(() => {
    document.title = title;
    const set = (selector, attr, value) => value && document.querySelector(selector)?.setAttribute(attr, value);
    set('meta[name="description"]', 'content', description);
    set('meta[property="og:title"]', 'content', title);
    set('meta[property="og:description"]', 'content', description);
    set('link[rel="canonical"]', 'href', SITE + location.pathname);
    set('meta[property="og:url"]', 'content', SITE + location.pathname);
  }, [title, description]);
}
