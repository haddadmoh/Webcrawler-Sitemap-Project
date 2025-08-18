import mysql from 'mysql2/promise';
import colors from 'colors/safe.js';

export const DB_CONFIG = {
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'crawler'
};

export const connectToDB = async () => {
    try {
        const db = await mysql.createConnection(DB_CONFIG);
        return db;
    } catch (err) {
        console.log(colors.red(`❌ Failed to connect to database: ${err.message}`));
        throw err;
    }
};

export const initializeTables = async (db) => {
    try {
        // Drop existing tables
        await db.execute('DROP TABLE IF EXISTS link_relations');
        await db.execute('DROP TABLE IF EXISTS links');
        
        // Create links table
        await db.execute(`
            CREATE TABLE links (
                id INT AUTO_INCREMENT PRIMARY KEY,
                url VARCHAR(2048) NOT NULL UNIQUE,
                in_sitemap BOOLEAN DEFAULT FALSE,
                crawled BOOLEAN DEFAULT FALSE,
                first_found_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_url (url(255))
            )
        `);

        // Create relations table
        await db.execute(`
            CREATE TABLE link_relations (
                id INT AUTO_INCREMENT PRIMARY KEY,
                from_link_id INT NOT NULL,
                to_link_id INT NOT NULL,
                found_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (from_link_id) REFERENCES links(id) ON DELETE CASCADE,
                FOREIGN KEY (to_link_id) REFERENCES links(id) ON DELETE CASCADE,
                UNIQUE KEY unique_relation (from_link_id, to_link_id)
            )
        `);

        console.log(colors.green('✅ Tables "links" and "link_relations" are ready'));
        return true;
    } catch (err) {
        console.log(colors.red(`❌ Failed to create tables: ${err.message}`));
        throw err;
    }
};