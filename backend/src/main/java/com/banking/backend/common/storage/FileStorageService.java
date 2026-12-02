package com.banking.backend.common.storage;

import com.banking.backend.common.exception.BadRequestException;
import com.banking.backend.common.exception.ResourceNotFoundException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

@Service
public class FileStorageService {

    private final Path rootDir;

    public FileStorageService(@Value("${app.storage.dir:./data/uploads}") String storageDir) {
        this.rootDir = Paths.get(storageDir).toAbsolutePath().normalize();
    }

    public String store(String bucket, UUID recordId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Uploaded file must not be empty");
        }
        String original = file.getOriginalFilename() != null ? file.getOriginalFilename() : "upload.bin";
        String safeName = Paths.get(original).getFileName().toString().replaceAll("[^a-zA-Z0-9._-]", "_");
        String relative = bucket + "/" + recordId + "_" + safeName;
        Path target = rootDir.resolve(relative).normalize();
        if (!target.startsWith(rootDir)) {
            throw new BadRequestException("Invalid file path");
        }
        try {
            Files.createDirectories(target.getParent());
            Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);
            return relative;
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to store file: " + safeName, ex);
        }
    }

    public Resource loadAsResource(String storagePath) {
        if (storagePath == null || storagePath.isBlank()) {
            throw new ResourceNotFoundException("No file stored for this record");
        }
        Path target = rootDir.resolve(storagePath).normalize();
        if (!target.startsWith(rootDir) || !Files.exists(target)) {
            throw new ResourceNotFoundException("Stored file not found: " + storagePath);
        }
        try {
            return new UrlResource(target.toUri());
        } catch (MalformedURLException ex) {
            throw new ResourceNotFoundException("Invalid stored file path: " + storagePath);
        }
    }
}
