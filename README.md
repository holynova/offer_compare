# OfferLens · Offer 比较神器

拿到几份中国大陆的工作 Offer 后，比较税前总包、税后现金、房租和日常开销后的结余，以及算上通勤的时薪。最多同时比较六份，支持查看五年趋势。

![三份虚构 Offer 的总包、现金、时薪和综合评分](./screenshot.png)

## 用自己的 Offer 试算

1. 点击 **添加 Offer**，选择 **添加到我的方案**。示例数据单独保存，示例中的公司和数字不代表实际待遇。
2. 先填公司和税前月薪。比如 12 个月固定薪资加 3 个月目标奖金，分别填 12 和 3。合同保证的第 13 薪填入固定薪数。
3. 展开 **五险一金与个税**，按实际缴费基数、个人比例和可抵扣金额修改。城市只作标记，默认值仅供试算。
4. 展开 **股票与期权**，填写一次授予的股票总值，或填股数和参考股价。期权另填行权价和兑现概率。两者共用汇率和五年归属比例。未上市股票可在股权明细中查看权益归零后的总包。
5. 在 **工作与生活** 里填通勤、工时、年假和日常支出，按个人判断给成长、团队和稳定性打分。
6. 保存后添加下一份。点击金额查看计算明细。切换情景、年份或偏好，查看哪些条件会改变推荐。五年趋势页的导出包含每年金额与累计值。

本工具在浏览器本地计算。当前浏览器的站点数据保存示例和个人方案，不同地址或浏览器之间不自动同步。清理站点数据会删除记录。CSV 包含薪酬信息，请妥善保管。

## 文档

- [最初的 README 和截图](./docs/README.original.md)
- [原始材料核对记录与本轮需求](./docs/requirements.md)
- [计算规则、假设与来源](./docs/calculation.md)

## 本地运行和验证

运行页面需要 Python 3，页面无需构建。本地不加载外部脚本，原有 Umami 访问统计仅在 holynova.github.io 启用。安装测试工具需要 Node.js 22 或更高版本和 pnpm。

```sh
pnpm start
```

打开 [本地预览](http://localhost:4826/)。另开终端运行下面的命令。已有对应浏览器时可跳过安装浏览器的步骤。

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium webkit
pnpm test
pnpm run qa
```

浏览器测试使用隔离的临时上下文，截图写入 `.artifacts/`。可通过 `BASE_URL` 指向其他预览地址，末尾保留斜杠。

公司标志取自 [Lobe Icons](https://github.com/lobehub/lobe-icons/tree/master/packages/static-svg)，附 [MIT 许可](./assets/lobe-LICENSE.txt)。界面图标取自 [Lucide](https://lucide.dev)，附 [许可](./assets/lucide-LICENSE.txt)。品牌归各权利人所有。
