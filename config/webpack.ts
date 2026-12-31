import path from "node:path";
import type { Configuration } from "webpack";
import type {} from "webpack-dev-server";
import HtmlWebpackPlugin from "html-webpack-plugin";
import tailwindcss from "@tailwindcss/postcss";

const root = path.resolve(import.meta.dirname, "..");
export default (_: unknown, args: { mode: string }): Configuration => {
  const prod = args.mode === "production";
  return {
    context: root,
    mode: prod ? "production" : "development",
    experiments: { css: true },
    entry: {
      "theme-icon": "./src/theme-icon.ts",
      "language-stats": "./src/main.tsx",
    },
    output: {
      path: path.join(root, "dist"),
      publicPath: "",
      filename: ({ chunk }) =>
        chunk?.name === "theme-icon"
          ? "theme-icon.js"
          : "assets/[name].[contenthash:8].js",
      chunkFilename: "assets/[name].[contenthash:8].js",
      clean: true,
      copy: "public",
      cssFilename: "assets/[name].[contenthash:8].css",
      assetModuleFilename: "assets/[name].[contenthash:8][ext]",
    },
    devtool: prod ? false : "eval-cheap-module-source-map",
    resolve: {
      extensions: [".tsx", ".ts", ".js", ".mjs"],
      alias: { "@": path.join(root, "src") },
    },
    module: {
      rules: [
        {
          test: /\.tsx?$/,
          include: path.join(root, "src"),
          use: {
            loader: "swc-loader",
            options: {
              jsc: {
                target: "es2022",
                parser: { syntax: "typescript", tsx: true },
                transform: { react: { runtime: "automatic" } },
              },
            },
          },
        },
        {
          test: /\.css$/,
          use: {
            loader: "postcss-loader",
            options: {
              postcssOptions: { plugins: [tailwindcss({ optimize: prod })] },
            },
          },
        },
      ],
    },
    plugins: [
      new HtmlWebpackPlugin({
        template: "src/index.html",
        scriptLoading: "defer",
      }),
    ],
    optimization: { splitChunks: { chunks: "all", maxSize: 850000 } },
    performance: { maxEntrypointSize: 384 * 1024, maxAssetSize: 256 * 1024 },
    devServer: {
      host: "127.0.0.1",
      port: Number(process.env.PORT ?? 4173),
      static: false,
      hot: false,
      liveReload: true,
    },
    stats: "errors-warnings",
  };
};
