(function () {
    function getItemPhotos(item) {
        const raw = item.photo ? [item.photo] : (Array.isArray(item.photos) ? item.photos : []);

        return raw.map(photo => {
            if (typeof photo === 'string' && photo.trim()) {
                return { src: photo.trim(), thumb: '' };
            }
            if (photo && typeof photo === 'object' && typeof photo.src === 'string' && photo.src.trim()) {
                return {
                    src: photo.src.trim(),
                    thumb: typeof photo.thumb === 'string' ? photo.thumb.trim() : ''
                };
            }
            return null;
        }).filter(Boolean);
    }

    function formatDate(value) {
        const parts = String(value || '').trim().split(/[/-]/);
        if (parts.length !== 3) return '';
        return parts[0] + '.' + parts[1].padStart(2, '0') + '.' + parts[2].padStart(2, '0');
    }

    function sortByDateDesc(items) {
        return items.slice().sort((a, b) =>
            String(b.date || '').replace(/\//g, '-').localeCompare(String(a.date || '').replace(/\//g, '-'))
        );
    }

    function setCountValue(element, value, animate, delay) {
        const target = Math.max(0, parseInt(value, 10) || 0);
        const reduceMotion = window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        if (element._countObserver) {
            element._countObserver.disconnect();
            element._countObserver = null;
        }

        if (!animate || reduceMotion || typeof window.IntersectionObserver !== 'function') {
            element.textContent = String(target);
            element.setAttribute('aria-label', String(target));
            return;
        }

        const digits = String(target).split('').map(Number);
        element.textContent = '';
        element.setAttribute('aria-label', String(target));

        const number = document.createElement('span');
        number.className = 'count-number';
        number.setAttribute('aria-hidden', 'true');

        digits.forEach(digit => {
            const digitWrap = document.createElement('span');
            digitWrap.className = 'count-digit';

            const reel = document.createElement('span');
            reel.className = 'count-digit-reel';

            for (let i = 0; i <= 9; i++) {
                const digitSpan = document.createElement('span');
                digitSpan.textContent = String(i);
                reel.appendChild(digitSpan);
            }

            digitWrap.appendChild(reel);
            number.appendChild(digitWrap);
        });

        element.appendChild(number);

        const reveal = () => {
            requestAnimationFrame(() => {
                number.querySelectorAll('.count-digit-reel').forEach((reel, index) => {
                    reel.style.transitionDelay = (delay + index * 0.06) + 's';
                    reel.style.transform = 'translateY(-' + (digits[index] * 1.1).toFixed(1) + 'em)';
                });
            });
        };

        const stats = element.closest('.footprint-stats');
        if (!stats) {
            reveal();
            return;
        }

        const observer = new window.IntersectionObserver((entries, currentObserver) => {
            if (!entries.some(entry => entry.isIntersecting)) return;
            reveal();
            currentObserver.disconnect();
            element._countObserver = null;
        }, { threshold: 0.35 });

        element._countObserver = observer;
        observer.observe(stats);
    }

    function renderRecent(items) {
        const entry = document.getElementById('recent-entry');
        const photo = document.getElementById('recent-photo');
        const date = document.getElementById('recent-date');
        const title = document.getElementById('recent-title');
        const latest = sortByDateDesc(items)[0];

        if (!latest) {
            date.textContent = '成长记录';
            title.textContent = '暂时无法加载最新记录';
            photo.hidden = true;
            entry.classList.add('is-empty');
            return;
        }

        const firstPhoto = getItemPhotos(latest)[0];
        date.textContent = formatDate(latest.date);
        title.textContent = latest.title || '新的成长记录';

        if (firstPhoto) {
            photo.src = firstPhoto.thumb || firstPhoto.src;
            photo.alt = latest.title || '谭燃最近的成长照片';
            photo.hidden = false;
            entry.classList.remove('is-empty');
        } else {
            photo.hidden = true;
            entry.classList.add('is-empty');
        }
    }

    function setupFixedCountAnimations() {
        const counters = Array.from(document.querySelectorAll('.footprint-stats strong[id$="-count"]'));
        counters.forEach((counter, index) => {
            setCountValue(counter, counter.dataset.count || counter.textContent.trim(), true, index * 0.12);
        });
    }

    function setupBlockAnimations(onComplete) {
        const blocks = Array.from(document.querySelectorAll(
            '.profile-card, .recent-card, .footprint-card, .hobby-card'
        ));
        if (!blocks.length) {
            window.setTimeout(onComplete, 300);
            return;
        }

        const reduceMotion = window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reduceMotion || typeof window.IntersectionObserver !== 'function') {
            window.setTimeout(onComplete, 300);
            return;
        }

        let remaining = blocks.length;
        let completed = false;

        const finishAll = () => {
            if (completed) return;
            completed = true;
            window.setTimeout(onComplete, 300);
        };

        const finishBlock = block => {
            if (block._blockAnimationDone) return;
            block._blockAnimationDone = true;

            if (block._blockAnimationFallback) {
                window.clearTimeout(block._blockAnimationFallback);
            }
            if (block._blockAnimationHandler) {
                block.removeEventListener('animationend', block._blockAnimationHandler);
            }

            remaining -= 1;
            if (remaining === 0) finishAll();
        };

        blocks.forEach((block, index) => {
            block.classList.add('block-reveal');
            block.style.setProperty('--block-delay', (index * 0.08) + 's');
        });

        const observer = new window.IntersectionObserver((entries, currentObserver) => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                const block = entry.target;
                block.classList.add('is-visible');
                currentObserver.unobserve(block);

                block._blockAnimationHandler = event => {
                    if (event.animationName === 'block-scale') finishBlock(block);
                };
                block.addEventListener('animationend', block._blockAnimationHandler);

                const delay = parseFloat(block.style.getPropertyValue('--block-delay')) || 0;
                block._blockAnimationFallback = window.setTimeout(
                    () => finishBlock(block),
                    800 + delay * 1000
                );
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -20px 0px' });

        blocks.forEach(block => observer.observe(block));
    }

    function setupHobbyAnimation() {
        const list = document.querySelector('.hobby-list');
        if (!list) return;

        if (typeof window.IntersectionObserver !== 'function') {
            list.classList.add('is-visible');
            return;
        }

        list.classList.add('is-ready');
        const observer = new window.IntersectionObserver((entries, currentObserver) => {
            if (!entries.some(entry => entry.isIntersecting)) return;
            list.classList.add('is-visible');
            currentObserver.disconnect();
        }, { threshold: 0.25 });

        observer.observe(list);
    }

    function loadHomeData() {
        setupBlockAnimations(setupFixedCountAnimations);
        setupHobbyAnimation();

        fetch('journal-data.json')
            .then(response => {
                if (!response.ok) throw new Error('HTTP ' + response.status);
                return response.json();
            })
            .then(data => {
                if (!Array.isArray(data)) throw new Error('日记数据格式错误');
                const validItems = data.filter(item => item && typeof item === 'object');
                renderRecent(validItems);
            })
            .catch(error => {
                console.error('加载首页成长数据失败:', error);
                renderRecent([]);
            });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', loadHomeData);
    } else {
        loadHomeData();
    }
})();
