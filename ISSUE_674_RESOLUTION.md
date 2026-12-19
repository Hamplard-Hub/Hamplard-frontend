# Issue #674 Resolution - package-lock.json Sync

## Problem
`package.json` and `package-lock.json` are out of sync. The `@next/bundle-analyzer@14.2.0` and its dependency tree are listed in `package.json` but missing from the lock file.

Running `npm ci` fails with:
```
npm ERR! code EUSAGE
npm ERR! package.json and package-lock.json are not in sync
```

## Solution

### Step 1: Run npm install from WSL
From within the WSL Linux environment, run:

```bash
cd ~/Hamplard-frontend
npm install
```

This will:
- Regenerate `package-lock.json` with all correct versions
- Include `@next/bundle-analyzer` and its dependencies (webpack-bundle-analyzer, gzip-size, opener, commander@7, etc.)
- Ensure Node 22 compatibility (as used in CI)

### Step 2: Verify Changes
After `npm install` completes:

```bash
# Verify the lock file is updated
git status

# Check npm ci now works
npm ci --dry-run
```

### Step 3: Commit Changes
```bash
git add package-lock.json
git commit -m "fix: regenerate package-lock.json to sync with package.json"
git push
```

### Step 4: CI Validation
The CI workflow will now:
1. Run `npm ci --dry-run` successfully (early detection step)
2. Install dependencies without sync errors
3. Run all tests and linting

## Why This Matters
- **CI Failures**: Every CI run currently fails during the install step
- **Development**: Developers may face inconsistent dependency trees
- **Consistency**: Lock file ensures reproducible installs across environments

## Technical Details
- Node version used in CI: 22.x
- Dependencies to include after regeneration: webpack-bundle-analyzer, gzip-size, opener, commander@7, and their entire dependency trees
- File: `package-lock.json` (should grow to include missing deps)
