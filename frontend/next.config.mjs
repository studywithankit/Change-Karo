/** @type {import('next').NextConfig} */
const developmentEval = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
const nextConfig = {
  reactStrictMode: true,
  agentRules: false,
  async redirects(){
    const targets={
      "/image-to-pdf":"/student-tools/document-scanner",
      "/resize-signature-in-kb":"/student-tools/signature-resizer",
      "/passport-size-photo-maker":"/student-tools/passport-photo-maker",
      "/pdf-tools-for-students":"/student-tools",
      "/prepare-documents-for-online-forms":"/student-tools/application-kit"
    }
    for(const [name,slug,sizes] of [["image","photo-resizer",[20,50,100,200]],["pdf","pdf-size-controller",[100,200,500,1000]]]){
      for(const n of sizes)targets[`/compress-${name}-to-${n===1000?"1mb":n+"kb"}`]=`/student-tools/${slug}?maxKB=${n}`
    }
    return Object.entries(targets).map(([source,destination])=>({source,destination,permanent:true}))
  },
  async headers() {
    return [
      {source:"/:name(application-kit-example-600|application-kit-example-1200|photo-resizer-example-600|photo-resizer-example-1200).:ext(webp|avif)",headers:[{key:"Cache-Control",value:"public, max-age=86400, stale-while-revalidate=604800"}]},
      {source:"/sw.js",headers:[{key:"Cache-Control",value:"no-cache"}]},
      {source:"/student-tools/:path*",headers:[{key:"Content-Security-Policy",value:`default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${developmentEval} blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data: blob:; img-src 'self' data: blob:; connect-src 'self' blob: data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'none'`}]},
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
