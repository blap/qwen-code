/**
 * Test file to verify no-useless-escape fixes
 * This test checks that backslashes in import paths are replaced with forward slashes
 */

/* eslint-disable @typescript-eslint/no-require-imports */
/* eslint-disable no-undef */
const fs = require('fs');
const path = require('path');

function testNoUselessEscapeFixes() {
    console.log('Testing no-useless-escape fixes...');
    
    // Define the files that should be checked
    const filesToCheck = [
        'packages/cli/src/ui/components/AutoAcceptIndicator.js',
        'packages/cli/src/ui/components/ContextUsageDisplay.js',
        'packages/cli/src/ui/components/ExitWarning.js',
        'packages/cli/src/ui/components/GeminiRespondingSpinner.js',
        'packages/cli/src/ui/components/Help.js',
        'packages/cli/src/ui/components/SessionSummaryDisplay.js',
        'packages/cli/src/ui/components/ShellModeIndicator.js',
        'packages/cli/src/ui/components/ShowMoreLines.js',
        'packages/cli/src/ui/components/Tips.js'
    ];
    
    let allTestsPassed = true;
    
    filesToCheck.forEach(filePath => {
        const absolutePath = path.join(__dirname, filePath);
        if (fs.existsSync(absolutePath)) {
            const content = fs.readFileSync(absolutePath, 'utf-8');
            // Check for backslashes in import paths
            const backslashImports = content.match(/from\s+['"][^'"]*\\[^'"]*['"]/g);
            
            if (backslashImports && backslashImports.length > 0) {
                console.log(`❌ FAIL: Found backslash imports in ${filePath}:`, backslashImports);
                allTestsPassed = false;
            } else {
                console.log(`✅ PASS: No backslash imports in ${filePath}`);
            }
        } else {
            console.log(`⚠️  SKIP: File does not exist ${filePath}`);
        }
    });
    
    if (allTestsPassed) {
        console.log('\n🎉 All no-useless-escape tests passed!');
        return true;
    } else {
        console.log('\n❌ Some tests failed!');
        return false;
    }
}

// Run the test
const testsPassed = testNoUselessEscapeFixes();
process.exit(testsPassed ? 0 : 1);