import { XMLParser } from 'fast-xml-parser';
import fetch from 'node-fetch';
import colors from 'colors/safe.js';

export class SitemapService {
    constructor(linkService) {
        this.linkService = linkService;
    }

    // Extract URLs from sitemap (recursive for sitemap index files)
    async extractSitemapUrls(sitemapUrl) {
        try {
            const response = await fetch(sitemapUrl);
            const xmlText = await response.text();
            const parser = new XMLParser();
            const result = parser.parse(xmlText);

            const urls = [];
            
            if (result.urlset?.url) {
                // Standard sitemap
                const urlList = Array.isArray(result.urlset.url) ? result.urlset.url : [result.urlset.url];
                urls.push(...urlList.map(item => item.loc));
            } else if (result.sitemapindex?.sitemap) {
                // Sitemap index file
                const sitemaps = Array.isArray(result.sitemapindex.sitemap) ? 
                    result.sitemapindex.sitemap : [result.sitemapindex.sitemap];
                
                for (const sitemap of sitemaps) {
                    const subUrls = await this.extractSitemapUrls(sitemap.loc);
                    urls.push(...subUrls);
                }
            }
            
            return urls;
        } catch (err) {
            console.log(colors.red(`❌ Failed to fetch sitemap: ${err.message}`));
            return [];
        }
    }

    // Process sitemap and add URLs to database
    async processSitemap(baseOrigin) {
        console.log(colors.yellow('\nExtracting links from sitemap...'));
        const sitemapUrl = new URL('/sitemap.xml', baseOrigin).toString();
        const sitemapUrls = await this.extractSitemapUrls(sitemapUrl);
        console.log(colors.green(`Found ${sitemapUrls.length} URLs in sitemap`));

        // Add sitemap URLs to database
        for (const url of sitemapUrls) {
            const linkId = await this.linkService.getOrCreateLink(url);
            if (linkId) {
                await this.linkService.markLinkInSitemap(url);
            }
        }

        return sitemapUrls.length;
    }
}