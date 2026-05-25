# Bismillah-ir-Rahman-ir-Rahim
#
# Quran Page Word Detector & Aligner
# Created by Antigravity
#
# /// script
# dependencies = [
#   "opencv-python-headless",
#   "numpy",
#   "pillow",
# ]
# ///

import os
import cv2
import csv
import argparse
import numpy as np

def detect_and_align_words(image_path, csv_path, output_img_path, thresh_val=150, max_gap=18, left_margin=430, right_margin=2260):
    print("Bismillah-ir-Rahman-ir-Rahim. Starting word detection...")
    
    if not os.path.exists(image_path):
        print(f"Error: Image file '{image_path}' not found.")
        return False
        
    # Load original image
    img = cv2.imread(image_path)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    h, w = gray.shape
    print(f"Loaded image: {w}x{h}")
    
    # 1. Binarize (foreground is white, background is black)
    _, thresh = cv2.threshold(gray, thresh_val, 255, cv2.THRESH_BINARY_INV)
    
    # Crop horizontally to typical Quran text area to avoid side borders/decorations
    mask = np.zeros_like(thresh)
    mask[:, left_margin:right_margin] = thresh[:, left_margin:right_margin]
    
    # 2. Line detection using horizontal projection profile on the middle column
    # For robust line peak detection, use only the clean center column of the page
    center_left = int(w * 0.3)
    center_right = int(w * 0.7)
    center_mask = np.zeros_like(thresh)
    center_mask[:, center_left:center_right] = thresh[:, center_left:center_right]
    h_proj = np.sum(center_mask, axis=1)
    
    window = 60
    peaks = []
    for y in range(window, h - window):
        val = h_proj[y]
        if val > 100 * 255:
            if val == np.max(h_proj[y - window : y + window + 1]):
                if not peaks or y - peaks[-1] > window:
                    peaks.append(y)
                    
    # The 15 text lines are between y=350 and y=3180 (excluding headers/footers)
    text_peaks = [p for p in peaks if 350 < p < 3180]
    num_lines = len(text_peaks)
    print(f"Detected {num_lines} text lines at peaks: {text_peaks}")
    
    if num_lines != 15:
        print("Warning: Standard Mushaf page has 15 lines. Detected:", num_lines)
        
    # Define vertical boundaries for each line based on halfway points between peaks
    boundaries = []
    for i in range(num_lines):
        if i == 0:
            sy = 350
        else:
            sy = (text_peaks[i-1] + text_peaks[i]) // 2
            
        if i == num_lines - 1:
            ey = 3200
        else:
            ey = (text_peaks[i] + text_peaks[i+1]) // 2
            
        boundaries.append((sy, ey))
        
    all_detected_words = []
    
    # 3. Process line by line to prevent adjacent lines from merging
    for line_idx, (sy, ey) in enumerate(boundaries):
        crop_h = ey - sy
        line_mask = mask[sy:ey, left_margin:right_margin]
        
        # Find contours inside this line band crop
        contours, _ = cv2.findContours(line_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        
        boxes = []
        for ctr in contours:
            x_c, y_c, w_c, h_c = cv2.boundingRect(ctr)
            if w_c > 3 and h_c > 3:
                # Filter out cut-in-half diacritics touching local crop borders
                is_touching_top = (y_c == 0)
                is_touching_bottom = (y_c + h_c == crop_h)
                if h_c <= 15 and (is_touching_top or is_touching_bottom):
                    continue
                # Save coordinates in global image space
                boxes.append((x_c + left_margin, y_c + sy, w_c, h_c))
                
        if not boxes:
            continue
            
        # 4. Cluster components on this line to form words
        n = len(boxes)
        parent = list(range(n))
        
        def find(i):
            path = []
            while parent[i] != i:
                path.append(i)
                i = parent[i]
            for node in path:
                parent[node] = i
            return i
            
        def union(i, j):
            root_i = find(i)
            root_j = find(j)
            if root_i != root_j:
                parent[root_i] = root_j
                
        # Merge components that overlap or are very close horizontally
        for i in range(n):
            for j in range(i + 1, n):
                x1_i, y1_i, w_i, h_i = boxes[i]
                x1_j, y1_j, w_j, h_j = boxes[j]
                x2_i = x1_i + w_i
                x2_j = x1_j + w_j
                
                # Check horizontal overlap
                overlap = max(0, min(x2_i, x2_j) - max(x1_i, x1_j))
                if overlap > 0:
                    union(i, j)
                else:
                    gap = max(x1_i, x1_j) - min(x2_i, x2_j)
                    if gap < max_gap:
                        union(i, j)
                        
        # Group components by parent root
        groups = {}
        for i in range(n):
            root = find(i)
            if root not in groups:
                groups[root] = []
            groups[root].append(boxes[i])
            
        # Create initial merged bounding box for each word group
        merged_words = []
        for g_boxes in groups.values():
            min_x = min(b[0] for b in g_boxes)
            max_x = max(b[0] + b[2] for b in g_boxes)
            min_y = min(b[1] for b in g_boxes)
            max_y = max(b[1] + b[3] for b in g_boxes)
            merged_words.append((min_x, min_y, max_x - min_x, max_y - min_y))
            
        # Sort merged words from right to left (RTL) since it's Arabic
        merged_words.sort(key=lambda b: b[0] + b[2], reverse=True)
        
        # Filter out tiny Waqf stop markers and stray diacritics (standalone components < 32x32 pixels)
        filtered_words = []
        for w_box in merged_words:
            if w_box[2] < 32 and w_box[3] < 32:
                continue
            filtered_words.append(w_box)
        merged_words = filtered_words
        
        # 5. Compute tight common y and h using only main word bodies (raw components with height >= 35)
        # This keeps the aligned line height extremely neat and consistent
        main_raw = [b for b in boxes if b[3] >= 35]
        if main_raw:
            line_min_y = min(b[1] for b in main_raw) - 10
            line_max_y = max(b[1] + b[3] for b in main_raw) + 10
            line_height = line_max_y - line_min_y
        else:
            # Fallback if no large components are present
            peak = text_peaks[line_idx]
            line_min_y = peak - 65
            line_height = 130
            
        for word_idx, (x, y, w_val, h_val) in enumerate(merged_words):
            all_detected_words.append({
                "line_no": line_idx + 1,
                "word_no": word_idx + 1,
                "x": x,
                "y": line_min_y,
                "w": w_val,
                "h": line_height
            })
            
    # 6. Save word data to CSV
    with open(csv_path, mode='w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=["line_no", "word_no", "x", "y", "w", "h"])
        writer.writeheader()
        for word in all_detected_words:
            writer.writerow(word)
            
    print(f"Successfully saved {len(all_detected_words)} word rectangles to '{csv_path}'.")
    
    # 7. Generate visualization debug image
    vis_img = img.copy()
    for word in all_detected_words:
        x, y, w_val, h_val = word["x"], word["y"], word["w"], word["h"]
        line_no, word_no = word["line_no"], word["word_no"]
        
        # Draw bounding box (green)
        cv2.rectangle(vis_img, (x, y), (x + w_val, y + h_val), (0, 255, 0), 2)
        
        # Add label text (red, top-left of box)
        label = f"{line_no}:{word_no}"
        cv2.putText(vis_img, label, (x, y - 5), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (0, 0, 255), 1, cv2.LINE_AA)
        
    cv2.imwrite(output_img_path, vis_img)
    print(f"Successfully saved debug visualization to '{output_img_path}'.")
    
    return True

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Detect and align words on a Quran page image.")
    parser.add_argument("--image", default="page3-1.png", help="Path to input page PNG image")
    parser.add_argument("--csv", default="detected_words.csv", help="Path to save output CSV file")
    parser.add_argument("--output-vis", default="detected_words.png", help="Path to save debug visualization image")
    parser.add_argument("--thresh", type=int, default=150, help="Binarization threshold (default: 150)")
    parser.add_argument("--gap", type=int, default=18, help="Horizontal word gap threshold (default: 18)")
    parser.add_argument("--left-margin", type=int, default=430, help="Horizontal left margin inside the vertical border (default: 430)")
    parser.add_argument("--right-margin", type=int, default=2260, help="Horizontal right margin inside the vertical border (default: 2260)")
    
    args = parser.parse_args()
    
    success = detect_and_align_words(
        image_path=args.image,
        csv_path=args.csv,
        output_img_path=args.output_vis,
        thresh_val=args.thresh,
        max_gap=args.gap,
        left_margin=args.left_margin,
        right_margin=args.right_margin
    )
    
    if success:
        print("Alhamdulillah! Word detection and alignment completed successfully.")
    else:
        print("Astagfirullah! An error occurred during execution.")
