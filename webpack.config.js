const path = require('path');
const fs = require('fs');
const webpack = require('webpack');
const MinimizerPlugin = require('minimizer-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const RemoveEmptyScriptsPlugin = require('webpack-remove-empty-scripts');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const WorkboxPlugin = require('workbox-webpack-plugin');
const { SubresourceIntegrityPlugin } = require('webpack-subresource-integrity');
const postcssColorMixFunction = require('@csstools/postcss-color-mix-function');
const { Hasher } = require('./hasher');
const { ErrorCodePlugin, PostCssOptimizationPlugin, MangleCssNamespacePlugin } = require('@erichsia7/webpack-plugins');

module.exports = (env, argv) => {
  return {
    plugins: [
      new RemoveEmptyScriptsPlugin(),
      new MiniCssExtractPlugin({
        filename: '[contenthash].css',
        runtime: false
      }),
      new MangleCssNamespacePlugin({
        prefixes: ['css_', 'm-css-', 'm-cssvar-'],
        mangleCssVariables: true,
        emitManifest: true
      }),
      new HtmlWebpackPlugin({
        template: './src/index.html', // Path to your custom HTML template file
        inject: 'head',
        minify: {
          collapseWhitespace: true,
          keepClosingSlash: true,
          removeComments: true,
          removeRedundantAttributes: false,
          removeScriptTypeAttributes: false,
          removeStyleLinkTypeAttributes: false,
          useShortDoctype: false,
          minifyJS: true // This option minifies inline JavaScript
        }
      }),
      new WorkboxPlugin.GenerateSW({
        clientsClaim: true,
        skipWaiting: true,
        exclude: [/\.map$/, /\.erm$/, /LICENSE\.txt$/],
        include: [/\.js|css|png$/, /index\.html$/],
        cacheId: `material-symbols-list-viewer`,
        navigateFallback: './index.html',
        navigateFallbackDenylist: [/\/[^\/]+\.(?!(html$))[^\/.]{0,}$/],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'google-fonts-stylesheets'
            }
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'google-fonts-sources'
            }
          },
          {
            urlPattern: /^https:\/\/erichsia7\.github\.io\/material-symbols-list\/manifest.json/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'material-symbols-list-manifest',
              expiration: {
                maxEntries: 8
              },
              matchOptions: {
                ignoreSearch: false
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            urlPattern: /^https:\/\/erichsia7\.github\.io\/material-symbols-list\/[a-z\-]+\.gz/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'material-symbols-list',
              expiration: {
                maxEntries: 32
              },
              matchOptions: {
                ignoreSearch: false
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          }
        ]
      }),
      new SubresourceIntegrityPlugin({
        hashFuncNames: ['sha512'], // Hash algorithms
        enabled: true
      })
    ],
    target: ['web', 'es6'], // Target the browser environment (es6 is the default for browsers)
    mode: 'production', // Set the mode to 'production' or 'development'
    entry: './src/index.ts', // Entry point of your application
    output: {
      filename: '[contenthash].js', // Output bundle filename
      hashFunction: Hasher,
      path: path.resolve(__dirname, 'dist'), // Output directory for bundled files
      publicPath: './',
      crossOriginLoading: 'anonymous', // Required for SRI
      library: {
        name: 'materialSymbolsListViewer',
        type: 'umd',
        umdNamedDefine: true,
        export: 'default'
      }
    },
    module: {
      rules: [
        {
          test: /\.js|ts|jsx|tsx$/, // Use babel-loader for TypeScript files
          exclude: [/node_modules/, /index\.html/],
          use: {
            loader: 'babel-loader',
            options: {
              presets: [
                [
                  '@babel/preset-env',
                  {
                    modules: false,
                    exclude: ['@babel/plugin-transform-regenerator', '@babel/plugin-transform-template-literals', '@babel/plugin-transform-for-of']
                  }
                ],
                [
                  '@babel/preset-typescript',
                  {
                    onlyRemoveTypeImports: false
                  }
                ]
              ],
              plugins: ['@babel/plugin-transform-runtime'],
              assumptions: {
                constantReexports: true
              }
            }
          }
        },
        {
          test: /\.css$/,
          use: [MiniCssExtractPlugin.loader, 'css-loader']
        }
      ]
    },
    resolve: {
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.css'], // File extensions to resolve
      mainFields: ['browser', 'module', 'main']
    },
    optimization: {
      minimize: true,
      minimizer: [
        new ErrorCodePlugin(),
        new MinimizerPlugin({
          test: /\.[cm]?js(\?.*)?$/i,
          minify: MinimizerPlugin.terserMinify,
          extractComments: true,
          minimizerOptions: {
            compress: {
              drop_console: [/* 'log', */ 'assert', 'clear', 'count', 'countReset', 'debug', 'dir', 'dirxml', 'error', 'group', 'groupCollapsed', 'groupEnd', 'info', 'profile', 'profileEnd', 'table', 'time', 'timeEnd', 'timeLog', 'timeStamp', 'trace', 'warn']
            }
          }
        }),
        new PostCssOptimizationPlugin({
          plugins: [postcssColorMixFunction({ preserve: false, enableProgressiveCustomProperties: false })]
        }),
        new MinimizerPlugin({
          test: /\.css(\?.*)?$/i,
          parallel: true,
          minify: {
            implementation: (input, sourceMap) => {
              // Require inside the function for parallel workers.
              const { cssnanoMinify } = require('minimizer-webpack-plugin');
              return cssnanoMinify(input, sourceMap, {
                options: {
                  discardComments: {
                    removeAll: true
                  }
                }
              });
            }
          }
        })
      ],
      splitChunks: {
        chunks: 'all',
        minSize: 25000,
        maxSize: 51200,
        cacheGroups: {
          default: {
            minChunks: 1,
            priority: -20,
            reuseExistingChunk: true
          }
        }
      },
      concatenateModules: true,
      chunkIds: 'deterministic',
      mangleExports: 'size',
      avoidEntryIife: true
    },
    devtool: 'source-map',
    devServer: {
      contentBase: path.join(__dirname, 'dist'),
      hot: false
    }
  };
};
