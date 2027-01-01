(() => {
	function updateCurrentYear() {
		const currentYear = String(new Date().getFullYear());

		document.querySelectorAll('#current-year, #wiki-current-year').forEach((element) => {
			element.textContent = currentYear;
		});
	}

	function initializeMobileNavigation() {
		const menuToggle = document.querySelector('.menu-toggle');
		const primaryNav = document.querySelector('#primary-nav');

		if (!menuToggle || !primaryNav) {
			return;
		}

		function closeMenu() {
			menuToggle.setAttribute('aria-expanded', 'false');
			menuToggle.setAttribute('aria-label', 'Open navigation');
			primaryNav.classList.remove('is-open');
		}

		menuToggle.addEventListener('click', () => {
			const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';

			menuToggle.setAttribute('aria-expanded', String(!isOpen));
			menuToggle.setAttribute('aria-label', isOpen ? 'Open navigation' : 'Close navigation');
			primaryNav.classList.toggle('is-open', !isOpen);
		});

		primaryNav.querySelectorAll('a').forEach((link) => {
			link.addEventListener('click', closeMenu);
		});

		document.addEventListener('keydown', (event) => {
			if (event.key === 'Escape') {
				closeMenu();
			}
		});

		document.addEventListener('click', (event) => {
			if (!primaryNav.contains(event.target) && !menuToggle.contains(event.target)) {
				closeMenu();
			}
		});
	}

	function initializeLandingNavigation() {
		const landingNav = document.querySelector('.primary-nav');
		const isWikiPage = document.body.classList.contains('wiki-site');

		if (!landingNav || isWikiPage) {
			return;
		}

		const sectionNavItems = Array.from(landingNav.querySelectorAll('.nav-link[href^="#"]'))
			.map((link) => ({
				link,
				section: document.querySelector(link.getAttribute('href'))
			}))
			.filter((item) => item.section);

		if (!sectionNavItems.length) {
			return;
		}

		const scrollSettleDelay = 220;
		let navigationScrollPending = false;
		let navigationScrollTimer = null;

		function setActiveSection(activeLink) {
			sectionNavItems.forEach(({ link }) => {
				const isActive = link === activeLink;

				link.classList.toggle('is-active', isActive);

				if (isActive) {
					link.setAttribute('aria-current', 'location');
				} else {
					link.removeAttribute('aria-current');
				}
			});
		}

		function updateActiveSection() {
			if (navigationScrollPending) {
				return;
			}

			const header = document.querySelector('.site-header');
			const activationLine = window.scrollY + (header ? header.offsetHeight : 0) + 24;
			let activeItem = sectionNavItems[0];

			sectionNavItems.forEach((item) => {
				const sectionTop = item.section.getBoundingClientRect().top + window.scrollY;

				if (sectionTop <= activationLine) {
					activeItem = item;
				}
			});

			const isAtPageBottom = window.scrollY > 0 &&
				window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 3;

			if (isAtPageBottom) {
				activeItem = sectionNavItems[sectionNavItems.length - 1];
			}

			setActiveSection(activeItem.link);
		}

		function finishNavigationScroll() {
			if (!navigationScrollPending) {
				return;
			}

			navigationScrollPending = false;
			window.clearTimeout(navigationScrollTimer);
			navigationScrollTimer = null;
			updateActiveSection();
		}

		function scheduleNavigationScrollFinish() {
			window.clearTimeout(navigationScrollTimer);
			navigationScrollTimer = window.setTimeout(finishNavigationScroll, scrollSettleDelay);
		}

		function interruptNavigationScroll() {
			if (navigationScrollPending) {
				finishNavigationScroll();
			}
		}

		sectionNavItems.forEach(({ link }) => {
			link.addEventListener('click', () => {
				setActiveSection(link);
				navigationScrollPending = true;
				scheduleNavigationScrollFinish();
			});
		});

		window.addEventListener('scroll', () => {
			if (navigationScrollPending) {
				scheduleNavigationScrollFinish();
				return;
			}

			updateActiveSection();
		}, {
			passive: true
		});

		// Keep the clicked section active during smooth scrolling, then resume scroll tracking.
		document.addEventListener('scrollend', finishNavigationScroll, {
			passive: true
		});

		window.addEventListener('wheel', interruptNavigationScroll, {
			passive: true
		});
		window.addEventListener('touchstart', interruptNavigationScroll, {
			passive: true
		});
		window.addEventListener('pointerdown', interruptNavigationScroll, {
			passive: true
		});

		window.addEventListener('keydown', (event) => {
			const scrollKeys = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '];
			const activeTag = document.activeElement ? document.activeElement.tagName : '';
			const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag);

			if (scrollKeys.includes(event.key) && !isTyping) {
				interruptNavigationScroll();
			}
		});

		window.addEventListener('hashchange', updateActiveSection);
		updateActiveSection();
	}

	function initializeWiki() {
		const pages = Array.from(document.querySelectorAll('.wiki-article[data-page]'));

		if (!pages.length) {
			return;
		}

		const pageLinks = Array.from(document.querySelectorAll('[data-page-link]'));
		const sidebar = document.querySelector('#wiki-sidebar');
		const sidebarToggle = document.querySelector('#wiki-sidebar-toggle');
		const breadcrumbCurrent = document.querySelector('#wiki-breadcrumb-current');
		const searchForm = document.querySelector('#wiki-search-form');
		const searchInput = document.querySelector('#wiki-search');
		const searchResults = document.querySelector('#wiki-search-results');
		const lightbox = document.querySelector('#image-lightbox');
		const lightboxImage = document.querySelector('#lightbox-image');
		const lightboxCaption = document.querySelector('#lightbox-caption');
		const lightboxCounter = document.querySelector('#lightbox-counter');
		const prevButton = document.querySelector('#lightbox-prev');
		const nextButton = document.querySelector('#lightbox-next');
		const closeButton = document.querySelector('#lightbox-close');
		const pageById = new Map(pages.map((page) => [page.dataset.page, page]));
		const imageButtons = Array.from(document.querySelectorAll('[data-lightbox-image]'));

		let activePage = 'overview';
		let activeImageIndex = 0;
		let lastImageTrigger = null;

		function hideSearchResults() {
			if (!searchResults || !searchInput) {
				return;
			}

			searchResults.hidden = true;
			searchInput.setAttribute('aria-expanded', 'false');
		}

		function showPage(id, updateHistory = true, scrollToTop = false) {
			const nextPage = pageById.get(id);

			if (!nextPage) {
				return;
			}

			activePage = nextPage.dataset.page;

			pages.forEach((page) => {
				page.hidden = page !== nextPage;
			});

			pageLinks.forEach((link) => {
				const isSelected = link.dataset.pageLink === activePage;

				link.classList.toggle('is-active', isSelected);

				if (isSelected && link.closest('.sidebar-subnav')) {
					const group = link.closest('details');

					if (group) {
						group.open = true;
					}
				}

				if (isSelected) {
					link.setAttribute('aria-current', 'page');
				} else {
					link.removeAttribute('aria-current');
				}
			});

			const pageTitle = nextPage.dataset.title || 'Documentation';

			if (breadcrumbCurrent) {
				breadcrumbCurrent.textContent = nextPage.dataset.title || 'Overview';
			}

			document.title = `CodeRed | ${pageTitle}`;

			if (updateHistory && window.location.hash !== `#${activePage}`) {
				window.history.pushState({
					page: activePage
				}, '', `#${activePage}`);
			}

			hideSearchResults();

			if (sidebar && sidebar.classList.contains('is-open')) {
				sidebar.classList.remove('is-open');

				if (sidebarToggle) {
					sidebarToggle.setAttribute('aria-expanded', 'false');
				}
			}

			const articleWrap = document.querySelector('.wiki-article-wrap');
			const isMobile = window.matchMedia('(max-width: 800px)').matches;
			const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

            if (scrollToTop) {
                window.scrollTo({
                    top: 0,
                    behavior: prefersReducedMotion ? 'auto' : 'smooth'
                });
            } else if (articleWrap && isMobile) {
                articleWrap.scrollIntoView({
                    behavior: prefersReducedMotion ? 'auto' : 'smooth',
                    block: 'start'
                });
            }
		}

		function initializeBackToTopLinks() {
			document.querySelectorAll('.back-to-top').forEach((link) => {
				link.addEventListener('click', (event) => {
					event.preventDefault();

					const prefersReducedMotion = window.matchMedia(
						'(prefers-reduced-motion: reduce)'
					).matches;

					window.scrollTo({
						top: 0,
						behavior: prefersReducedMotion ? 'auto' : 'smooth'
					});
				});
			});
		}

		function initializePageNavigation() {
			pageLinks.forEach((link) => {
				link.addEventListener('click', (event) => {
					const pageId = link.dataset.pageLink;

					if (!pageById.has(pageId)) {
						return;
					}

					event.preventDefault();
					showPage(pageId);
				});
			});

			if (sidebarToggle && sidebar) {
				sidebarToggle.addEventListener('click', () => {
					const isOpen = sidebarToggle.getAttribute('aria-expanded') !== 'true';

					sidebarToggle.setAttribute('aria-expanded', String(isOpen));
					sidebar.classList.toggle('is-open', isOpen);
				});
			}

			function syncPageWithLocation() {
				const id = window.location.hash.slice(1);

				if (!id) {
					showPage('overview', false);
				} else if (pageById.has(id)) {
					showPage(id, false);
				}
			}

			window.addEventListener('popstate', syncPageWithLocation);
			window.addEventListener('hashchange', () => {
				const id = window.location.hash.slice(1);

				if (pageById.has(id) && id !== activePage) {
					showPage(id, false);
				}
			});
		}

		function initializeSearch() {
			if (!searchInput || !searchResults || !searchForm) {
				return;
			}

			const searchablePages = pages.map((page) => ({
				id: page.dataset.page,
				title: page.dataset.title || page.dataset.page,
				summary: page.dataset.summary || '',
				haystack: `${page.dataset.title || ''} ${page.dataset.summary || ''} ${page.textContent || ''}`.toLowerCase()
			}));

			function renderSearchResults() {
				const query = searchInput.value.trim().toLowerCase();

				searchResults.replaceChildren();

				if (!query) {
					hideSearchResults();
					return [];
				}

				const matches = searchablePages
					.filter((page) => page.haystack.includes(query))
					.slice(0, 7);

				if (!matches.length) {
					const empty = document.createElement('div');

					empty.className = 'search-no-results';
					empty.textContent = 'No matching topics. Try a different keyword.';
					searchResults.appendChild(empty);
				} else {
					matches.forEach((page) => {
						const link = document.createElement('a');
						const title = document.createElement('strong');
						const summary = document.createElement('span');

						link.className = 'search-result';
						link.href = `#${page.id}`;
						link.setAttribute('role', 'option');

						title.textContent = page.title;
						summary.textContent = page.summary;

						link.append(title, summary);
                        link.addEventListener('click', (event) => {
                            event.preventDefault();
                            showPage(page.id, true, true);
                            searchInput.value = '';
                            hideSearchResults();
                        });

						searchResults.appendChild(link);
					});
				}

				searchResults.hidden = false;
				searchInput.setAttribute('aria-expanded', 'true');

				return matches;
			}

			searchInput.addEventListener('input', renderSearchResults);

			searchForm.addEventListener('submit', (event) => {
				event.preventDefault();

				const matches = renderSearchResults();
				const query = searchInput.value.trim().toLowerCase();
				const exactTitle = searchablePages.find((page) => page.title.toLowerCase() === query);

				if (exactTitle) {
					showPage(exactTitle.id, true, true);
					searchInput.value = '';
				} else if (matches.length === 1) {
					showPage(matches[0].id, true, true);
					searchInput.value = '';
				} else if (matches.length > 1) {
					searchResults.querySelectorAll('.search-result').forEach((item) => {
						item.classList.remove('is-first-result');
					});

					const firstResult = searchResults.querySelector('.search-result');

					if (firstResult) {
						firstResult.classList.add('is-first-result');
					}
				}
			});

			document.addEventListener('click', (event) => {
				if (!searchForm.contains(event.target)) {
					hideSearchResults();
				}
			});

			document.addEventListener('keydown', (event) => {
				const activeTag = document.activeElement ? document.activeElement.tagName : '';
				const isTyping = ['INPUT', 'TEXTAREA'].includes(activeTag);
				const isUnmodifiedSlash = event.key === '/' &&
					!event.ctrlKey &&
					!event.metaKey &&
					!event.altKey;

				if (isUnmodifiedSlash && !isTyping) {
					event.preventDefault();
					searchInput.focus();
				}

				if (event.key === 'Escape') {
					hideSearchResults();
				}
			});
		}

		function initializeLightbox() {
			function setLightboxImage(index) {
				if (!imageButtons.length || !lightboxImage) {
					return;
				}

				activeImageIndex = (index + imageButtons.length) % imageButtons.length;

				const trigger = imageButtons[activeImageIndex];
				const preview = trigger.querySelector('img');
				const source = trigger.dataset.lightboxImage;

				lightboxImage.src = source;
				lightboxImage.alt = preview ? preview.alt : 'Expanded screenshot';

				if (lightboxCaption) {
					lightboxCaption.textContent = trigger.dataset.caption ||
						(preview ? preview.alt : 'Screenshot preview');
				}

				if (lightboxCounter) {
					const current = String(activeImageIndex + 1).padStart(2, '0');
					const total = String(imageButtons.length).padStart(2, '0');

					lightboxCounter.textContent = `${current} / ${total}`;
				}

				const hasMultipleImages = imageButtons.length > 1;

				if (prevButton) {
					prevButton.disabled = !hasMultipleImages;
				}

				if (nextButton) {
					nextButton.disabled = !hasMultipleImages;
				}
			}

			imageButtons.forEach((button, index) => {
				button.addEventListener('click', () => {
					if (!lightbox || typeof lightbox.showModal !== 'function') {
						console.error('Wiki lightbox dialog is missing or unsupported.');
						return;
					}

					lastImageTrigger = button;
					setLightboxImage(index);
					lightbox.showModal();

					if (closeButton) {
						closeButton.focus();
					}
				});
			});

			if (prevButton) {
				prevButton.addEventListener('click', () => {
					setLightboxImage(activeImageIndex - 1);
				});
			}

			if (nextButton) {
				nextButton.addEventListener('click', () => {
					setLightboxImage(activeImageIndex + 1);
				});
			}

			if (closeButton && lightbox) {
				closeButton.addEventListener('click', () => {
					lightbox.close();
				});
			}

			if (lightbox) {
				lightbox.addEventListener('click', (event) => {
					const image = lightbox.querySelector('#lightbox-image');

					if (event.target.closest('button')) {
						return;
					}

					if (image) {
						const imageHasLoaded =
							image.complete && image.naturalWidth > 0 && image.naturalHeight > 0;

						if (!imageHasLoaded && event.target === image) {
							return;
						}

						if (imageHasLoaded) {
							const rect = image.getBoundingClientRect();

							if (rect.width > 0 && rect.height > 0) {
								const scale = Math.min(
									1,
									rect.width / image.naturalWidth,
									rect.height / image.naturalHeight
								);
								const renderedWidth = image.naturalWidth * scale;
								const renderedHeight = image.naturalHeight * scale;
								const left = rect.left + (rect.width - renderedWidth) / 2;
								const top = rect.top + (rect.height - renderedHeight) / 2;
								const clickedActualImage =
									event.clientX >= left &&
									event.clientX <= left + renderedWidth &&
									event.clientY >= top &&
									event.clientY <= top + renderedHeight;

								if (clickedActualImage) {
									return;
								}
							}
						}
					}

					lightbox.close();
				});

				lightbox.addEventListener('close', () => {
					if (lastImageTrigger) {
						lastImageTrigger.focus();
					}
				});
			}

			document.addEventListener('keydown', (event) => {
				if (!lightbox || !lightbox.open) {
					return;
				}

				if (event.key === 'ArrowLeft') {
					setLightboxImage(activeImageIndex - 1);
				}

				if (event.key === 'ArrowRight') {
					setLightboxImage(activeImageIndex + 1);
				}
			});
		}

		initializeBackToTopLinks();
		initializePageNavigation();
		initializeSearch();
		initializeLightbox();

		const initialPage = window.location.hash.slice(1);
		showPage(pageById.has(initialPage) ? initialPage : 'overview', false);
	}

	updateCurrentYear();
	initializeMobileNavigation();
	initializeLandingNavigation();
	initializeWiki();
})();