const express = require("express");
const xlsx = require("xlsx");
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const { sendResponse } = require("../utils/common");
const upload = require("../utils/multer");
const cloudinary = require("../utils/cloudinary");

const Product = require("../model/product.Schema");
const Category = require("../model/category.Schema");
const SubCategory = require("../model/subCategory.Schema");
const NlevelCategory = require("../model/nLevelCategory.Schema");
const Brand = require("../model/brand.Schema");
const Zipcode = require("../model/zipcode.Schema");

const sonehatExcelController = express.Router();


const isHttpUrl = (s) => typeof s === "string" && /^https?:\/\//i.test(s);
const isDataUri = (s) => typeof s === "string" && s.startsWith("data:");

const uploadImage = async (input, folder) => {
  if (!input || typeof input !== "string") return "";
  try {
    if (isHttpUrl(input) || isDataUri(input)) {
      const res = await cloudinary.uploader.upload(input, { folder });
      return res.secure_url;
    }
    if (!path.isAbsolute(input)) {
      const abs = path.join(process.cwd(), input);
      if (fs.existsSync(abs)) {
        const ext = path.extname(abs).replace(".", "") || "jpeg";
        const fileData = fs.readFileSync(abs, { encoding: "base64" });
        const dataURI = `data:image/${ext};base64,${fileData}`;
        const res = await cloudinary.uploader.upload(dataURI, { folder });
        return res.secure_url;
      }
    }
    console.warn("Unsupported path:", input);
    return "";
  } catch (err) {
    console.error("Cloudinary upload error:", err);
    return "";
  }
};

const normalizeSonehatData = async (item) => {
  if (item.category && typeof item.category === "string") {
    const cat = await Category.findOne({ name: item.category.trim() });
    item.categoryId = cat ? cat._id : null;
  }
  if (item.subCategory && typeof item.subCategory === "string") {
    const sub = await SubCategory.findOne({ name: item.subCategory.trim() });
    item.subCategoryId = sub ? sub._id : null;
  }
  if (item.nLevelCategory && typeof item.nLevelCategory === "string") {
    const nlevel = await NlevelCategory.findOne({ name: item.nLevelCategory.trim() });
    item.nLevelCategoryId = nlevel ? nlevel._id : null;
  }

  // Brand mapping
  if (item.brand && typeof item.brand === "string") {
    const brandDoc = await Brand.findOne({ name: item.brand.trim() });
    item.brandId = brandDoc ? brandDoc._id : null;
  }

  // Zipcodes mapping
  if (item.zipcodes && typeof item.zipcodes === "string") {
    const zips = item.zipcodes.split(",").map((z) => z.trim());
    const zipDocs = await Zipcode.find({ code: { $in: zips } });
    item.zipcodeId = zipDocs.map((z) => z._id);
  }

  // Images
  item.productHeroImage = item.productHeroImage
    ? await uploadImage(item.productHeroImage, "sonehat/products")
    : "";

  if (item.productGallery && typeof item.productGallery === "string") {
    const gallery = item.productGallery.split(",").map((s) => s.trim()).filter(Boolean);
    const uploadedGallery = [];
    for (const g of gallery) {
      const url = await uploadImage(g, "sonehat/products/gallery");
      if (url) uploadedGallery.push(url);
    }
    item.productGallery = uploadedGallery;
  } else {
    item.productGallery = [];
  }

  // Tags
  if (item.tags && typeof item.tags === "string") {
    item.tags = item.tags.split(",").map((t) => t.trim());
  } else {
    item.tags = [];
  }

  // Clean unnecessary fields from Excel
  delete item.category;
  delete item.subCategory;
  delete item.nLevelCategory;
  delete item.brand;
  delete item.zipcodes;

  return item;
};


// Upload / Update products
sonehatExcelController.post("/upload-or-update", upload.single("file"), async (req, res) => {
  try {
    if (!req.file)
      return sendResponse(res, 400, "Failed", { message: "No file uploaded", statusCode: 400 });

    const workbook = xlsx.readFile(req.file.path);
    const sheetName = workbook.SheetNames[0];
    const jsonData = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName]);

    fs.unlinkSync(req.file.path);

    const insertedProducts = [];
    const updatedProducts = [];

    for (const item of jsonData.filter((i) => i.name && i.price)) {
      const normalizedItem = await normalizeSonehatData(item);

      const existingProduct = await Product.findOne({ name: normalizedItem.name });
      if (existingProduct) {
        await Product.updateOne({ _id: existingProduct._id }, { $set: normalizedItem });
        updatedProducts.push(existingProduct.name);
      } else {
        const newProduct = await Product.create(normalizedItem);
        insertedProducts.push(newProduct.name);
      }
    }

    let message =
      insertedProducts.length && updatedProducts.length
        ? "Products uploaded and updated successfully!"
        : insertedProducts.length
        ? "Products uploaded successfully!"
        : updatedProducts.length
        ? "Products updated successfully!"
        : "No products uploaded or updated.";

    return sendResponse(res, 200, "Success", {
      message,
      insertedCount: insertedProducts.length,
      inserted: insertedProducts,
      updatedCount: updatedProducts.length,
      updated: updatedProducts,
    });
  } catch (error) {
    console.error("Upload Error:", error);
    return sendResponse(res, 500, "Failed", { message: error.message || "Internal Server Error" });
  }
});

// Export products
sonehatExcelController.post("/export", async (req, res) => {
  try {
    const { format = "excel" } = req.body;

    const products = await Product.find()
      .populate("categoryId", "name")
      .populate("subCategoryId", "name")
      .populate("nLevelCategoryId", "name")
      .populate("brandId", "name")
      .populate("zipcodeId", "code")
      .lean();

    const processedProducts = products.map((p) => ({
      name: p.name || "",
      tags: Array.isArray(p.tags) ? p.tags.join(", ") : "",
      productType: p.productType || "",
      tax: p.tax || "",
      madeIn: p.madeIn || "",
      hsnCode: p.hsnCode || "",
      shortDescription: p.shortDescription || "",
      minOrderQuantity: p.minOrderQuantity || "",
      maxOrderQuantity: p.maxOrderQuantity || "",
      warrantyPeriod: p.warrantyPeriod || "",
      guaranteePeriod: p.guaranteePeriod || "",
      category: p.categoryId?.name || "",
      subCategory: p.subCategoryId?.name || "",
      nLevelCategory: p.nLevelCategoryId?.name || "",
      stockQuantity: p.stockQuantity || 0,
      brand: p.brandId?.name || "",
      zipcodes: Array.isArray(p.zipcodeId) ? p.zipcodeId.map((z) => z.code).join(", ") : "",
      price: p.price || 0,
      discountedPrice: p.discountedPrice || 0,
      productHeroImage: p.productHeroImage || "",
      productGallery: Array.isArray(p.productGallery) ? p.productGallery.join(", ") : "",
      status: p.status || "pending",
    }));

    let fileBuffer, contentType, fileExtension;
    if (format === "excel") {
      const wb = xlsx.utils.book_new();
      const ws = xlsx.utils.json_to_sheet(processedProducts);
      xlsx.utils.book_append_sheet(wb, ws, "Products");
      fileBuffer = xlsx.write(wb, { type: "buffer", bookType: "xlsx" });
      contentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      fileExtension = "xlsx";
    } else if (format === "csv") {
      const ws = xlsx.utils.json_to_sheet(processedProducts);
      fileBuffer = Buffer.from(xlsx.utils.sheet_to_csv(ws), "utf-8");
      contentType = "text/csv";
      fileExtension = "csv";
    } else {
      return sendResponse(res, 400, "Failed", { message: "Invalid export format", statusCode: 400 });
    }

    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Disposition", `attachment; filename=SonehatProducts.${fileExtension}`);
    res.send(fileBuffer);
  } catch (error) {
    console.error("Export Error:", error);
    return sendResponse(res, 500, "Failed", { message: error.message || "Internal Server Error" });
  }
});

// Sample template download
sonehatExcelController.get("/sample", async (req, res) => {
  try {
    const format = (req.query.format || "excel").toLowerCase();

    const headers = [
      "name",
      "tags",
      "productType",
      "tax",
      "madeIn",
      "hsnCode",
      "shortDescription",
      "minOrderQuantity",
      "maxOrderQuantity",
      "warrantyPeriod",
      "guaranteePeriod",
      "category",
      "subCategory",
      "nLevelCategory",
      "stockQuantity",
      "brand",
      "zipcodes",
      "price",
      "discountedPrice",
      "productHeroImage",
      "productGallery",
      "status",
    ];

    const ws = xlsx.utils.aoa_to_sheet([headers]);
    const wb = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(wb, ws, "Sample");

    let fileBuffer, contentType, fileExtension;

    if (format === "excel") {
      fileBuffer = xlsx.write(wb, { type: "buffer", bookType: "xlsx" });
      contentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      fileExtension = "xlsx";
    } else if (format === "csv") {
      fileBuffer = Buffer.from(xlsx.utils.sheet_to_csv(ws), "utf-8");
      contentType = "text/csv";
      fileExtension = "csv";
    } else if (format === "txt") {
      const txtData = xlsx.utils.sheet_to_txt(ws, { FS: "\t" });
      fileBuffer = Buffer.from(txtData, "utf-8");
      contentType = "text/plain";
      fileExtension = "txt";
    } else {
      return sendResponse(res, 400, "Failed", { message: "Invalid format. Use excel, csv, or txt.", statusCode: 400 });
    }

    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Disposition", `attachment; filename=SonehatProductTemplate.${fileExtension}`);
    res.send(fileBuffer);
  } catch (error) {
    console.error("Sample File Download Error:", error);
    return sendResponse(res, 500, "Failed", { message: error.message || "Internal Server Error" });
  }
});

module.exports = sonehatExcelController;
