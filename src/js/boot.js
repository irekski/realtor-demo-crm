// Runs first (tiny, blocking). Marks the page as JS-enabled so reveal styles apply; failsafe un-hides content if the main script dies.
(function(){var d=document.documentElement;d.classList.add('js');
setTimeout(function(){if(!window.RD_OK){d.classList.add('ready');var a=document.querySelectorAll('[data-reveal]');for(var i=0;i<a.length;i++)a[i].classList.add('in');}},3500);})();
