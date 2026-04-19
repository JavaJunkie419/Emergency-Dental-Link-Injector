import FTP from 'ftp';

/**
 * FTP Cache Clearer for Elementor CSS files
 * Clears cached CSS after page updates
 */
class FTPCacheClearer {
  constructor(host, user, password) {
    this.host = host;
    this.user = user;
    this.password = password;
  }

  /**
   * Clear Elementor CSS cache by removing cached files
   * @returns {Promise<boolean>} True if successful
   */
  async clearElementorCache() {
    return new Promise((resolve, reject) => {
      const ftp = new FTP();

      ftp.on('ready', () => {
        // Navigate to cache directory
        const cacheDir = '/wp-content/uploads/elementor/css';

        ftp.list(cacheDir, (err, list) => {
          if (err) {
            // Cache dir might not exist yet, that's ok
            ftp.end();
            return resolve(true);
          }

          if (!list || list.length === 0) {
            ftp.end();
            return resolve(true);
          }

          // Delete all CSS files in cache
          let deletedCount = 0;
          let deleteQueue = list
            .filter(file => file.name.endsWith('.css'))
            .map(file => file.name);

          if (deleteQueue.length === 0) {
            ftp.end();
            return resolve(true);
          }

          const deleteNext = () => {
            if (deleteQueue.length === 0) {
              ftp.end();
              return resolve(true);
            }

            const file = deleteQueue.shift();
            const filePath = `${cacheDir}/${file}`;

            ftp.delete(filePath, (err) => {
              if (!err) {
                deletedCount++;
              }
              deleteNext();
            });
          };

          deleteNext();
        });
      });

      ftp.on('error', (err) => {
        reject(new Error(`FTP error: ${err.message}`));
      });

      ftp.on('close', () => {
        // Connection closed
      });

      // Connect
      ftp.connect({
        host: this.host,
        port: 21,
        user: this.user,
        password: this.password,
        connTimeout: 10000,
        pasvTimeout: 10000,
        keepalive: 10000
      });

      // Safety timeout
      setTimeout(() => {
        try {
          ftp.end();
        } catch (e) {}
        reject(new Error('FTP timeout'));
      }, 30000);
    });
  }
}

export default FTPCacheClearer;
