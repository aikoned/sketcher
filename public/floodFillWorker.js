// Web Worker for flood fill algorithm - prevents UI freezing on large fills

self.onmessage = function(e) {
    const { imageData, startX, startY, fillColor, width, height } = e.data;
    const data = imageData.data;
    
    // Convert hex color to RGB
    const fillRGB = hexToRgb(fillColor);
    if (!fillRGB) {
        self.postMessage({ success: false, error: 'Invalid fill color' });
        return;
    }
    
    // Get target color at start position (including alpha)
    const startIdx = (startY * width + startX) * 4;
    const targetR = data[startIdx];
    const targetG = data[startIdx + 1];
    const targetB = data[startIdx + 2];
    const targetA = data[startIdx + 3];
    
    // Don't fill if target is same as fill color (with full alpha)
    if (targetR === fillRGB.r && targetG === fillRGB.g && targetB === fillRGB.b && targetA === 255) {
        self.postMessage({ success: true, imageData: imageData, noChange: true });
        return;
    }
    
    // Use scanline flood fill algorithm for better performance
    const stack = [[startX, startY]];
    const visited = new Uint8Array(width * height); // More efficient than Set for large canvases
    
    while (stack.length > 0) {
        let [x, y] = stack.pop();
        
        // Move left to find the start of this line segment
        while (x > 0 && matchesTarget(data, (y * width + x - 1) * 4, targetR, targetG, targetB, targetA) && !visited[y * width + x - 1]) {
            x--;
        }
        
        let spanAbove = false;
        let spanBelow = false;
        
        // Fill to the right
        while (x < width && matchesTarget(data, (y * width + x) * 4, targetR, targetG, targetB, targetA) && !visited[y * width + x]) {
            const idx = (y * width + x) * 4;
            
            // Fill this pixel
            data[idx] = fillRGB.r;
            data[idx + 1] = fillRGB.g;
            data[idx + 2] = fillRGB.b;
            data[idx + 3] = 255;
            visited[y * width + x] = 1;
            
            // Check pixel above
            if (y > 0) {
                const aboveMatches = matchesTarget(data, ((y - 1) * width + x) * 4, targetR, targetG, targetB, targetA) && !visited[(y - 1) * width + x];
                if (!spanAbove && aboveMatches) {
                    stack.push([x, y - 1]);
                    spanAbove = true;
                } else if (spanAbove && !aboveMatches) {
                    spanAbove = false;
                }
            }
            
            // Check pixel below
            if (y < height - 1) {
                const belowMatches = matchesTarget(data, ((y + 1) * width + x) * 4, targetR, targetG, targetB, targetA) && !visited[(y + 1) * width + x];
                if (!spanBelow && belowMatches) {
                    stack.push([x, y + 1]);
                    spanBelow = true;
                } else if (spanBelow && !belowMatches) {
                    spanBelow = false;
                }
            }
            
            x++;
        }
    }
    
    self.postMessage({ success: true, imageData: imageData });
};

function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
    } : null;
}

function matchesTarget(data, idx, targetR, targetG, targetB, targetA, tolerance = 32) {
    // Check alpha first - if target is transparent (low alpha), only match other transparent pixels
    // If target is opaque, only match opaque pixels with similar color
    const pixelA = data[idx + 3];
    
    // If target is mostly transparent, match pixels that are also mostly transparent
    if (targetA < 128) {
        return pixelA < 128;
    }
    
    // For opaque targets, check color with tolerance and ensure pixel is also opaque
    if (pixelA < 128) {
        return false; // Don't cross into transparent areas
    }
    
    return Math.abs(data[idx] - targetR) <= tolerance &&
           Math.abs(data[idx + 1] - targetG) <= tolerance &&
           Math.abs(data[idx + 2] - targetB) <= tolerance;
}
