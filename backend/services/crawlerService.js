import puppeteer from 'puppeteer';
import colors from 'colors/safe.js';

export class CrawlerService {
    constructor(linkService, options = {}) {
        this.linkService = linkService;
        this.maxPages = options.maxPages || 1860;
        this.crawlDelay = options.crawlDelay || 500;
        this.pageTimeout = options.pageTimeout || 10000;
        this.visitedLinks = new Set();
    }

    // Reset crawler state
    reset() {
        this.visitedLinks = new Set();
    }

    // Crawl a single page and extract links
    async crawlPage(url, page, baseOrigin) {
        const normalizedUrl = this.linkService.normalizeUrl(url);
        if (!normalizedUrl || this.visitedLinks.has(normalizedUrl)) return;
        if (this.visitedLinks.size >= this.maxPages) return;
        
        this.visitedLinks.add(normalizedUrl);
        console.log(colors.yellow(`\nCrawling (${this.visitedLinks.size}/${this.maxPages}): ${normalizedUrl}`));

        // Get or create link in database
        const linkId = await this.linkService.getOrCreateLink(normalizedUrl);
        if (!linkId) return;

        try {
            // Add delay between requests
            await new Promise(resolve => setTimeout(resolve, this.crawlDelay));
            
            // Navigate to page
            await page.goto(normalizedUrl, { 
                waitUntil: ['domcontentloaded', 'networkidle0'],
                timeout: this.pageTimeout 
            });
        } catch (err) {
            console.log(colors.red(`❌ Failed: ${normalizedUrl} - ${err.message}`));
            // Mark as crawled even on error, but with no links
            await this.linkService.markLinkCrawled(linkId, []);
            return;
        }

        // Extract all links from the page
        const foundLinks = await page.evaluate((origin) => {
            const linkElements = Array.from(document.querySelectorAll('a[href]'));
            return linkElements
                .map(link => {
                    try {
                        const url = new URL(link.href, origin);
                        url.hash = '';
                        return url.toString();
                    } catch (e) {
                        return null;
                    }
                })
                .filter(link => link && link.startsWith(origin));
        }, baseOrigin);

        // Mark link as crawled and add relations
        await this.linkService.markLinkCrawled(linkId, foundLinks);

        // Continue recursive crawling
        for (const link of foundLinks) {
            if (this.visitedLinks.size >= this.maxPages) break;
            await this.crawlPage(link, page, baseOrigin);
        }
    }

    // Start crawling process
    async startCrawling(startUrl) {
        const baseOrigin = new URL(startUrl).origin;
        
        console.log(colors.yellow('\nStarting crawler...'));
        const browser = await puppeteer.launch();
        const page = await browser.newPage();

        try {
            await this.crawlPage(startUrl, page, baseOrigin);
        } finally {
            await browser.close();
        }

        return {
            visitedPages: this.visitedLinks.size,
            baseOrigin
        };
    }
}