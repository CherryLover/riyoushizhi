// Cities: name, latitude, longitude, time zone.
export const CITIES = {
  "东亚": [
    ["曲阜", 35.60, 117.00, "Asia/Shanghai"], ["北京", 39.91, 116.40, "Asia/Shanghai"], ["上海", 31.23, 121.47, "Asia/Shanghai"],
    ["天津", 39.13, 117.20, "Asia/Shanghai"], ["重庆", 29.56, 106.55, "Asia/Shanghai"], ["哈尔滨", 45.80, 126.53, "Asia/Shanghai"],
    ["长春", 43.88, 125.32, "Asia/Shanghai"], ["沈阳", 41.80, 123.43, "Asia/Shanghai"], ["大连", 38.91, 121.61, "Asia/Shanghai"],
    ["呼和浩特", 40.84, 111.75, "Asia/Shanghai"], ["石家庄", 38.04, 114.51, "Asia/Shanghai"], ["太原", 37.87, 112.55, "Asia/Shanghai"],
    ["济南", 36.65, 117.12, "Asia/Shanghai"], ["青岛", 36.07, 120.38, "Asia/Shanghai"], ["郑州", 34.75, 113.62, "Asia/Shanghai"],
    ["洛阳", 34.62, 112.45, "Asia/Shanghai"], ["西安", 34.34, 108.94, "Asia/Shanghai"], ["兰州", 36.06, 103.83, "Asia/Shanghai"],
    ["西宁", 36.62, 101.78, "Asia/Shanghai"], ["银川", 38.49, 106.23, "Asia/Shanghai"], ["乌鲁木齐", 43.83, 87.62, "Asia/Shanghai"],
    ["拉萨", 29.65, 91.14, "Asia/Shanghai"], ["成都", 30.57, 104.07, "Asia/Shanghai"], ["昆明", 25.04, 102.71, "Asia/Shanghai"],
    ["贵阳", 26.65, 106.63, "Asia/Shanghai"], ["武汉", 30.59, 114.31, "Asia/Shanghai"], ["长沙", 28.23, 112.94, "Asia/Shanghai"],
    ["南昌", 28.68, 115.86, "Asia/Shanghai"], ["合肥", 31.82, 117.23, "Asia/Shanghai"], ["南京", 32.06, 118.80, "Asia/Shanghai"],
    ["苏州", 31.30, 120.59, "Asia/Shanghai"], ["杭州", 30.27, 120.16, "Asia/Shanghai"], ["宁波", 29.87, 121.54, "Asia/Shanghai"],
    ["福州", 26.07, 119.30, "Asia/Shanghai"], ["厦门", 24.48, 118.09, "Asia/Shanghai"], ["广州", 23.13, 113.26, "Asia/Shanghai"],
    ["深圳", 22.54, 114.06, "Asia/Shanghai"], ["南宁", 22.82, 108.37, "Asia/Shanghai"], ["海口", 20.04, 110.20, "Asia/Shanghai"],
    ["香港", 22.30, 114.17, "Asia/Hong_Kong"], ["澳门", 22.19, 113.54, "Asia/Macau"], ["台北", 25.04, 121.56, "Asia/Taipei"],
    ["东京", 35.68, 139.69, "Asia/Tokyo"], ["首尔", 37.57, 126.98, "Asia/Seoul"],
  ],
  "更远的地方": [
    ["新加坡", 1.29, 103.85, "Asia/Singapore"], ["吉隆坡", 3.14, 101.69, "Asia/Kuala_Lumpur"], ["曼谷", 13.76, 100.50, "Asia/Bangkok"],
    ["悉尼", -33.87, 151.21, "Australia/Sydney"], ["墨尔本", -37.81, 144.96, "Australia/Melbourne"],
    ["伦敦", 51.51, -0.13, "Europe/London"], ["巴黎", 48.86, 2.35, "Europe/Paris"], ["柏林", 52.52, 13.40, "Europe/Berlin"],
    ["马德里", 40.42, -3.70, "Europe/Madrid"], ["罗马", 41.90, 12.50, "Europe/Rome"], ["莫斯科", 55.76, 37.62, "Europe/Moscow"],
    ["开罗", 30.04, 31.24, "Africa/Cairo"], ["约翰内斯堡", -26.20, 28.05, "Africa/Johannesburg"],
    ["纽约", 40.71, -74.01, "America/New_York"], ["多伦多", 43.65, -79.38, "America/Toronto"],
    ["芝加哥", 41.88, -87.63, "America/Chicago"], ["洛杉矶", 34.05, -118.24, "America/Los_Angeles"],
    ["旧金山", 37.77, -122.42, "America/Los_Angeles"], ["温哥华", 49.28, -123.12, "America/Vancouver"],
    ["墨西哥城", 19.43, -99.13, "America/Mexico_City"], ["圣保罗", -23.55, -46.63, "America/Sao_Paulo"],
    ["布宜诺斯艾利斯", -34.60, -58.38, "America/Argentina/Buenos_Aires"],
  ],
};
// Chinese eras by the year they begin (astronomical years: 0 is 1 BC).
export const ERAS = [[-769, "春秋"], [-474, "战国"], [-220, "秦"], [-201, "西汉"], [9, "新莽"], [25, "东汉"], [220, "三国"], [266, "晋"], [420, "南北朝"], [581, "隋"], [618, "唐"], [907, "五代"], [960, "宋"], [1271, "宋元之际"], [1279, "元"], [1368, "明"], [1644, "清"], [1912, "现代"]];
export const eraOf = y => { let r = ERAS[0][1]; for (const [a, n] of ERAS) if (y >= a) r = n; return r; };
