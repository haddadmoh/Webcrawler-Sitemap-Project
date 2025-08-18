import colors from 'colors/safe.js';

export class LinkService {
    constructor(db) {
        this.db = db;
        this.linkIdMap = new Map(); // Cache for URL to ID mapping
    }

    // Normalize URL by removing hash
    normalizeUrl(url) {
        try {
            const parsed = new URL(url);
            parsed.hash = '';
            return parsed.toString();
        } catch (e) {
            return null;
        }
    }

    // Get or create a link in the database
    async getOrCreateLink(url) {
        const normalizedUrl = this.normalizeUrl(url);
        if (!normalizedUrl) return null;

        // Check cache first
        if (this.linkIdMap.has(normalizedUrl)) {
            return this.linkIdMap.get(normalizedUrl);
        }

        try {
            // Try to insert new link
            const [result] = await this.db.execute(
                'INSERT IGNORE INTO links (url) VALUES (?)',
                [normalizedUrl]
            );

            let linkId;
            if (result.insertId > 0) {
                linkId = result.insertId;
            } else {
                // Link exists, get its ID
                const [rows] = await this.db.execute('SELECT id FROM links WHERE url = ?', [normalizedUrl]);
                linkId = rows[0].id;
            }

            this.linkIdMap.set(normalizedUrl, linkId);
            return linkId;
        } catch (err) {
            console.log(colors.red(`❌ DB Error getting/creating link: ${err.message}`));
            return null;
        }
    }

    // Mark link as being in sitemap
    async markLinkInSitemap(url) {
        const normalizedUrl = this.normalizeUrl(url);
        if (!normalizedUrl) return;

        try {
            await this.db.execute(
                'UPDATE links SET in_sitemap = TRUE WHERE url = ?',
                [normalizedUrl]
            );
        } catch (err) {
            console.log(colors.red(`❌ DB Error marking sitemap: ${err.message}`));
        }
    }

    // Mark link as crawled and add relations
    async markLinkCrawled(fromLinkId, foundLinks) {
        try {
            // Mark source link as crawled
            await this.db.execute('UPDATE links SET crawled = TRUE WHERE id = ?', [fromLinkId]);

            // Add relations to found links
            for (const foundUrl of foundLinks) {
                const toLinkId = await this.getOrCreateLink(foundUrl);
                if (toLinkId && toLinkId !== fromLinkId) {
                    try {
                        await this.db.execute(
                            'INSERT IGNORE INTO link_relations (from_link_id, to_link_id) VALUES (?, ?)',
                            [fromLinkId, toLinkId]
                        );
                    } catch (relationErr) {
                        // Ignore duplicate relation errors
                    }
                }
            }
        } catch (err) {
            console.log(colors.red(`❌ DB Error marking crawled: ${err.message}`));
        }
    }

    // Get comprehensive statistics
    async getStats() {
        const [statsRows] = await this.db.execute(`
            SELECT
                COUNT(*) as total_links,
                SUM(CASE WHEN crawled = TRUE THEN 1 ELSE 0 END) as crawled_links,
                SUM(CASE WHEN in_sitemap = TRUE THEN 1 ELSE 0 END) as sitemap_links,
                SUM(CASE WHEN in_sitemap = TRUE AND crawled = FALSE THEN 1 ELSE 0 END) as sitemap_only,
                SUM(CASE WHEN in_sitemap = FALSE AND crawled = TRUE THEN 1 ELSE 0 END) as crawler_only
            FROM links
        `);

        const [relationRows] = await this.db.execute('SELECT COUNT(*) as total_relations FROM link_relations');

        return {
            totalLinks: statsRows[0].total_links || 0,
            crawledLinks: statsRows[0].crawled_links || 0,
            sitemapLinks: statsRows[0].sitemap_links || 0,
            sitemapOnly: statsRows[0].sitemap_only || 0,
            crawlerOnly: statsRows[0].crawler_only || 0,
            totalRelations: relationRows[0].total_relations || 0
        };
    }

// Get graph data for React Flow
async getGraphData(nodeLimit = 500, edgeLimit = 1000) {
    // Get nodes (links) with their status
    const [nodes] = await this.db.execute(`
        SELECT 
            id,
            url,
            in_sitemap,
            crawled,
            CASE 
                WHEN in_sitemap = TRUE AND crawled = TRUE THEN 'both'
                WHEN in_sitemap = TRUE AND crawled = FALSE THEN 'sitemap'
                WHEN in_sitemap = FALSE AND crawled = TRUE THEN 'crawler'
                ELSE 'unknown'
            END as status
        FROM links
        LIMIT ?
    `, [nodeLimit]);

    // Extract the IDs from the limited nodes for the edges query
    const nodeIds = nodes.map(node => node.id);
    
    if (nodeIds.length === 0) {
        return { nodes: [], edges: [] };
    }

    // Create placeholders for the IN clause
    const placeholders = nodeIds.map(() => '?').join(',');
    
    // Get edges (relations) between nodes - using the actual IDs instead of subqueries
    const [edges] = await this.db.execute(`
        SELECT 
            lr.from_link_id as source,
            lr.to_link_id as target,
            from_links.url as source_url,
            to_links.url as target_url
        FROM link_relations lr
        JOIN links from_links ON lr.from_link_id = from_links.id
        JOIN links to_links ON lr.to_link_id = to_links.id
        WHERE from_links.id IN (${placeholders})
        AND to_links.id IN (${placeholders})
        LIMIT ?
    `, [...nodeIds, ...nodeIds, edgeLimit]);

    return {
        nodes: nodes.map(node => ({
            id: node.id.toString(),
            url: node.url,
            label: new URL(node.url).pathname || '/',
            status: node.status,
            data: {
                url: node.url,
                inSitemap: node.in_sitemap,
                crawled: node.crawled,
                status: node.status
            }
        })),
        edges: edges.map((edge, index) => ({
            id: `edge-${index}`,
            source: edge.source.toString(),
            target: edge.target.toString(),
            data: {
                sourceUrl: edge.source_url,
                targetUrl: edge.target_url
            }
        }))
    };
}

    // Get relations data
    async getRelations(limit = 1000) {
        const [relations] = await this.db.execute(`
            SELECT 
                from_links.url as from_url,
                to_links.url as to_url,
                from_links.in_sitemap as from_sitemap,
                from_links.crawled as from_crawled,
                to_links.in_sitemap as to_sitemap,
                to_links.crawled as to_crawled
            FROM link_relations lr
            JOIN links from_links ON lr.from_link_id = from_links.id
            JOIN links to_links ON lr.to_link_id = to_links.id
            LIMIT ?
        `, [limit]);

        return relations;
    }
}