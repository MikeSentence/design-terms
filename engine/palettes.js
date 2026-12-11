/*! 配色:三组,分别给三个方向用。每个方向自己定纸色(paper)与墨色(ink)。
    colors 是示例瓦片用的大色块;瓦片上的前景色由引擎按对比度自动从 ink / paper 里挑。
    色值必须是 #rgb 或 #rrggbb(引擎要算亮度)。 */
(function () {
  const VC = (window.VC = window.VC || {});

  VC.palettes = {
    /* 色块墙:纸色就是墙面的颜色,每套配色连墙面一起换 */
    wall: [
      { id: 'festive', name: '节庆', paper: '#F3EDE3', ink: '#16120E', mut: '#6F665C', acc: '#E8442B',
        colors: ['#E8442B', '#1D4FD7', '#F2B705', '#1E9E5A', '#D22F86', '#5FB9DF'] },
      { id: 'neon', name: '霓虹', paper: '#0F0E13', ink: '#F2EFE9', mut: '#9A94A8', acc: '#C6F432',
        colors: ['#7A3CFF', '#FF3D8A', '#16D6C0', '#FFB020', '#3D8BFF', '#C6F432'] },
      { id: 'clay', name: '黏土', paper: '#FFE9D6', ink: '#3B2A20', mut: '#8A7060', acc: '#E8542F',
        colors: ['#FFB59E', '#FFD98E', '#BFE3C0', '#B9D3F5', '#E3C0F2', '#FF8A7A'] },
      { id: 'aurora', name: '极光', paper: '#07111F', ink: '#EAF4FF', mut: '#8A9BB0', acc: '#52F2C8',
        colors: ['#0E7C7B', '#17A398', '#52F2C8', '#4C86C6', '#7B5EA7', '#F25F8C'] },
      { id: 'film', name: '胶片', paper: '#221A14', ink: '#F2E6D5', mut: '#A89684', acc: '#E07A3F',
        colors: ['#E07A3F', '#2F8F83', '#D9A441', '#9A4C7A', '#CBBFA8', '#4977A3'] },
      { id: 'ink', name: '墨', paper: '#E4E1D8', ink: '#141414', mut: '#6E6C66', acc: '#D22F2F',
        colors: ['#141414', '#FFFFFF', '#D22F2F', '#8C8A84', '#3A3A3A', '#B9B6AD'] }
    ],

    /* 样张:纸色固定,只换平涂的色块 */
    paper: [
      { id: 'dance', name: '舞踊', paper: '#EFE7D3', ink: '#17130E', mut: '#6E6452', acc: '#D9381E',
        colors: ['#D9381E', '#17130E', '#E8B52A', '#3B6D9C', '#C15238', '#22304A'] },
      { id: 'rimpa', name: '琳派', paper: '#EFE7D3', ink: '#17130E', mut: '#6E6452', acc: '#C9A227',
        colors: ['#C9A227', '#3E6B3A', '#F7F3E8', '#5B3A6E', '#C33C2E', '#8C8F7A'] },
      { id: 'ai', name: '藍染', paper: '#EFE7D3', ink: '#17130E', mut: '#6E6452', acc: '#1B3A6B',
        colors: ['#1B3A6B', '#6FA8C4', '#F5F1E6', '#0E1B2E', '#6A4C9C', '#3E9C93'] },
      { id: 'toko', name: '陶土', paper: '#EFE7D3', ink: '#17130E', mut: '#6E6452', acc: '#B5583A',
        colors: ['#B5583A', '#8A8F7A', '#F3EEE2', '#D9822B', '#2A2724', '#5F6F4A'] },
      { id: 'momo', name: '桃砂', paper: '#EFE7D3', ink: '#17130E', mut: '#6E6452', acc: '#C8322B',
        colors: ['#E39AA6', '#C8322B', '#2F5D50', '#F6EFDF', '#1E1C18', '#6B3A4B'] },
      { id: 'gunjo', name: '群青', paper: '#EFE7D3', ink: '#17130E', mut: '#6E6452', acc: '#2B4FA0',
        colors: ['#2B4FA0', '#D4A93C', '#F4EEE0', '#B3232B', '#1E2A44', '#3E9C93'] }
    ],

    /* 暗房:纸色固定为暖炭黑,色块像屏幕一样亮着 */
    dark: [
      { id: 'bento', name: '便当', paper: '#151417', ink: '#F2EEE7', mut: '#948E96', acc: '#0A84FF',
        colors: ['#0A84FF', '#30D158', '#FF9F0A', '#FF375F', '#BF5AF2', '#64D2FF'] },
      { id: 'brutal', name: '粗野', paper: '#151417', ink: '#F2EEE7', mut: '#948E96', acc: '#F5E216',
        colors: ['#5B2EFF', '#E8347A', '#F5E216', '#19C6E6', '#FF7A1A', '#F4F1EA'] },
      { id: 'aurora', name: '极光', paper: '#151417', ink: '#F2EEE7', mut: '#948E96', acc: '#52F2C8',
        colors: ['#17A398', '#52F2C8', '#7B5EA7', '#3D8BFF', '#F25F8C', '#FFD166'] },
      { id: 'clay', name: '黏土', paper: '#151417', ink: '#F2EEE7', mut: '#948E96', acc: '#FFB59E',
        colors: ['#FFB59E', '#FFD98E', '#BFE3C0', '#B9D3F5', '#E3C0F2', '#F6A8C8'] },
      { id: 'film', name: '胶片', paper: '#151417', ink: '#F2EEE7', mut: '#948E96', acc: '#E07A3F',
        colors: ['#E07A3F', '#2F8F83', '#D9A441', '#9A4C7A', '#CBBFA8', '#4977A3'] },
      { id: 'sumi', name: '墨朱', paper: '#151417', ink: '#F2EEE7', mut: '#948E96', acc: '#D22F2F',
        colors: ['#F2EEE7', '#D22F2F', '#3A3A3A', '#8C8A84', '#B3261E', '#5C5C66'] }
    ]
  };
})();
