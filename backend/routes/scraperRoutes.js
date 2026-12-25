import express from 'express';
import colors from 'colors/safe.js';
import { connectToDB, initializeTables } from '../config/database.js';
import { LinkService } from '../services/linkService.js';
import { SitemapService } from '../services/sitemapService.js';
import { CrawlerService } from '../services/crawlerService.js';

const router = express.Router();

// Main scraping route
router.post('/scrape', async (req, res) => {
    try {
        const { url } = req.body;
        
        if (!url) {
            return res.status(400).json({ error: 'URL is required' });
        }

        console.log(colors.green('🚀 Starting scraping process...'));
        
        // Initialize database connection
        const db = await connectToDB();
        await initializeTables(db);
        console.log(colors.green('✅ Connected to MySQL database'));

        // Initialize services
        const linkService = new LinkService(db);
        const sitemapService = new SitemapService(linkService);
        const crawlerService = new CrawlerService(linkService);

        // Reset crawler state
        crawlerService.reset();

        // Process sitemap
        const baseOrigin = new URL(url).origin;
        await sitemapService.processSitemap(baseOrigin);

        // Start crawling
        const crawlResults = await crawlerService.startCrawling(url);

        // Get final statistics
        const stats = await linkService.getStats();

        console.log(colors.green('\n=== Results ==='));
        console.log(colors.green(`Total unique links found: ${stats.totalLinks}`));
        console.log(colors.green(`Links crawled: ${stats.crawledLinks}`));
        console.log(colors.green(`Links in sitemap: ${stats.sitemapLinks}`));
        console.log(colors.yellow(`Links only in sitemap: ${stats.sitemapOnly}`));
        console.log(colors.yellow(`Links only crawled: ${stats.crawlerOnly}`));
        console.log(colors.blue(`Total link relations: ${stats.totalRelations}`));

        await db.end();
        console.log(colors.green('\n✅ Scraping completed!'));

        res.json({
            success: true,
            message: 'Scraping completed successfully',
            results: stats
        });

    } catch (error) {
        console.error(colors.red(`❌ Error during scraping: ${error.message}`));
        res.status(500).json({ 
            error: 'Internal server error', 
            message: error.message 
        });
    }
});

// Get statistics
router.get('/stats', async (req, res) => {
    try {
        const db = await connectToDB();
        const linkService = new LinkService(db);
        const stats = await linkService.getStats();
        await db.end();
        res.json(stats);
    } catch (error) {
        res.status(500).json({ error: 'Failed to get stats' });
    }
});

// Get graph data for React Flow
router.get('/graph-data', async (req, res) => {
    try {
        const db = await connectToDB();
        const linkService = new LinkService(db);
        const graphData = await linkService.getGraphData();
        await db.end();
        res.json(graphData);
    } catch (error) {
        console.error('Graph data error:', error);
        res.status(500).json({ error: 'Failed to get graph data' });
    }
});

// Get relations data
router.get('/relations', async (req, res) => {
    try {
        const db = await connectToDB();
        const linkService = new LinkService(db);
        const relations = await linkService.getRelations();
        await db.end();
        res.json({ relations });
    } catch (error) {
        res.status(500).json({ error: 'Failed to get relations' });
    }
});

export default router;