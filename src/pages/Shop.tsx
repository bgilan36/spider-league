import { Helmet } from "react-helmet-async";
import { Page, PageTitle } from "@/components/ui/page";
import Segmented from "@/components/ui/segmented";
import { useState } from "react";

interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  category: string;
}

const Shop = () => {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const products: Product[] = [
    {
      id: "tshirt-short",
      name: "Spider League Short Sleeve T-Shirt",
      description: "Premium cotton t-shirt featuring the iconic Spider League logo. Perfect for everyday wear or showing your spider battle pride.",
      price: 24.99,
      image: "/images/shop/shop-short-sleeve.png",
      category: "apparel"
    },
    {
      id: "tshirt-long",
      name: "Spider League Long Sleeve T-Shirt", 
      description: "Comfortable long sleeve tee with Spider League branding. Great for cooler weather or layering.",
      price: 29.99,
      image: "/images/shop/shop-long-sleeve.png",
      category: "apparel"
    },
    {
      id: "hoodie-zip",
      name: "Spider League Full-Zip Hoodie",
      description: "Premium fleece hoodie with full zip and Spider League embroidered logo. The ultimate in comfort and style.",
      price: 54.99,
      image: "/images/shop/shop-hoodie.png",
      category: "apparel"
    },
    {
      id: "koozie",
      name: "Spider League Beer Can Koozie",
      description: "Keep your drinks cold while representing the Spider League. Fits standard 12oz cans perfectly.",
      price: 9.99,
      image: "/images/shop/shop-koozie.png",
      category: "accessories"
    },
    {
      id: "stickers",
      name: "Spider League Sticker Pack",
      description: "High-quality vinyl sticker pack featuring various Spider League designs. Weather-resistant and perfect for laptops, water bottles, and more.",
      price: 7.99,
      image: "/images/shop/shop-stickers.png",
      category: "accessories"
    }
  ];

  const categories = [
    { id: "all", name: "All Products" },
    { id: "apparel", name: "Apparel" },
    { id: "accessories", name: "Accessories" }
  ];

  const filteredProducts = selectedCategory === "all" 
    ? products 
    : products.filter(product => product.category === selectedCategory);

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>Shop — Spider League</title>
        <meta name="description" content="Get official Spider League merchandise including t-shirts, hoodies, koozies, and stickers." />
        <link rel="canonical" href="https://www.spiderleague.app/shop" />
        <meta property="og:title" content="Spider League Shop" />
        <meta property="og:description" content="Official Spider League merchandise: t-shirts, long sleeves, hoodies, koozies, and sticker packs." />
        <meta property="og:url" content="https://www.spiderleague.app/shop" />
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Spider League Shop",
          url: "https://www.spiderleague.app/shop",
          hasPart: products.map((p) => ({
            "@type": "Product",
            name: p.name,
            description: p.description,
            category: p.category,
            offers: {
              "@type": "Offer",
              price: p.price.toFixed(2),
              priceCurrency: "USD",
              availability: "https://schema.org/OutOfStock"
            }
          }))
        })}</script>
      </Helmet>
      
      <Page>
        <PageTitle title="Shop">Spider League gear is on the way. Here's what's planned. Nothing is for sale yet.</PageTitle>
        <Segmented label="Category" value={selectedCategory} onChange={setSelectedCategory} options={categories.map((c) => ({ value: c.id, label: c.name }))} className="mb-8" />
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-3 lg:gap-x-6">
          {filteredProducts.map((product) => (
            <article key={product.id}>
              <img src={product.image} alt="" loading="lazy" className="aspect-square w-full rounded-xl bg-secondary object-cover" />
              <div className="mt-3 flex items-baseline justify-between gap-3"><h2 className="font-semibold leading-snug">{product.name.replace(/^Spider League /, "")}</h2><span className="font-score text-lg font-semibold">${product.price}</span></div>
              <p className="mt-1 text-sm text-muted-foreground">{product.description}</p>
            </article>
          ))}
        </div>
      </Page>
    </div>
  );
};

export default Shop;
