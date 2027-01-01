// पहली बार होम पेज खुलने पर ही शुरुआत वाले शब्द दिखें
(function () { var b = (window.KIRANA_STATIC || {}).base || ''; try { if (location.pathname === b + '/' && !location.hash && !matchMedia('(prefers-reduced-motion:reduce)').matches && !sessionStorage.getItem('kirana-op')) { document.documentElement.classList.add('opn'); sessionStorage.setItem('kirana-op', 1) } } catch (e) {} })()
