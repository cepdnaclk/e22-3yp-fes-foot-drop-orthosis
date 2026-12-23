const fs = require("fs");
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

/**
 * Windows + OneDrive + Node.js 24 workaround:
 * OneDrive attaches Cloud Filter Reparse Points (FILE_ATTRIBUTE_REPARSE_POINT)
 * to synced files and directories. On Windows, fs.readdir(..., { withFileTypes: true })
 * misreports those OneDrive entries as Dirent symlinks (isSymbolicLink() === true),
 * causing @expo/metro-file-map to call fs.promises.readlink() and crash with EINVAL.
 *
 * Checking fs.lstat confirms whether the entry is an actual symlink vs a normal
 * OneDrive-synced file or directory.
 */
if (process.platform === "win32") {
  const origReaddir = fs.readdir.bind(fs);
  const origReaddirSync = fs.readdirSync.bind(fs);
  const origPromisesReaddir = fs.promises.readdir.bind(fs.promises);

  function patchDirentWithStat(entry, stat) {
    if (!stat.isSymbolicLink()) {
      const isDir = stat.isDirectory();
      const isFile = stat.isFile();
      entry.isSymbolicLink = () => false;
      entry.isDirectory = () => isDir;
      entry.isFile = () => isFile;
    }
  }

  fs.readdir = function patchedReaddir(dirPath, options, callback) {
    if (typeof options === "function") {
      return origReaddir(dirPath, options);
    }
    if (!options || typeof options !== "object" || !options.withFileTypes) {
      return origReaddir(dirPath, options, callback);
    }

    return origReaddir(dirPath, options, (err, entries) => {
      if (err || !Array.isArray(entries)) {
        return callback(err, entries);
      }

      const suspect = entries.filter(
        (e) => e && typeof e.isSymbolicLink === "function" && e.isSymbolicLink()
      );
      if (suspect.length === 0) {
        return callback(null, entries);
      }

      let remaining = suspect.length;
      const dirStr = String(dirPath);
      for (const entry of suspect) {
        const fullPath = path.join(dirStr, String(entry.name));
        fs.lstat(fullPath, (statErr, stat) => {
          if (!statErr && stat) {
            patchDirentWithStat(entry, stat);
          } else {
            entry.isSymbolicLink = () => false;
          }
          remaining -= 1;
          if (remaining === 0) {
            callback(null, entries);
          }
        });
      }
    });
  };

  fs.readdirSync = function patchedReaddirSync(dirPath, options) {
    const entries = origReaddirSync(dirPath, options);
    if (options && typeof options === "object" && options.withFileTypes && Array.isArray(entries)) {
      const dirStr = String(dirPath);
      for (const entry of entries) {
        if (entry && typeof entry.isSymbolicLink === "function" && entry.isSymbolicLink()) {
          try {
            const stat = fs.lstatSync(path.join(dirStr, String(entry.name)));
            patchDirentWithStat(entry, stat);
          } catch {
            entry.isSymbolicLink = () => false;
          }
        }
      }
    }
    return entries;
  };

  fs.promises.readdir = async function patchedPromisesReaddir(dirPath, options) {
    const entries = await origPromisesReaddir(dirPath, options);
    if (options && typeof options === "object" && options.withFileTypes && Array.isArray(entries)) {
      const dirStr = String(dirPath);
      await Promise.all(
        entries.map(async (entry) => {
          if (entry && typeof entry.isSymbolicLink === "function" && entry.isSymbolicLink()) {
            try {
              const stat = await fs.promises.lstat(path.join(dirStr, String(entry.name)));
              patchDirentWithStat(entry, stat);
            } catch {
              entry.isSymbolicLink = () => false;
            }
          }
        })
      );
    }
    return entries;
  };
}

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

const existingBlockList = Array.isArray(config.resolver.blockList)
  ? config.resolver.blockList
  : config.resolver.blockList
    ? [config.resolver.blockList]
    : [];

config.resolver.blockList = [...existingBlockList, /[\\/]\.bin[\\/]/];

module.exports = config;
