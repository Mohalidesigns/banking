package com.banking.backend.common.api;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.lang.reflect.Constructor;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Every response DTO must serialise with exactly the JSON field names the entity used to
 * (so the frontend Api*Service contracts keep working), minus storagePath which is never exposed.
 */
class DtoContractTest {

    private static final List<String> DTO_HOLDERS = List.of(
            "com.banking.backend.supervision.dto.SupervisionDtos",
            "com.banking.backend.examination.dto.ExaminationDtos",
            "com.banking.backend.surveillance.dto.SurveillanceDtos",
            "com.banking.backend.prudential.dto.PrudentialDtos",
            "com.banking.backend.regulatory.dto.RegulatoryDtos",
            "com.banking.backend.specialist.dto.SpecialistDtos",
            "com.banking.backend.enforcement.dto.EnforcementDtos",
            "com.banking.backend.intelligence.dto.IntelligenceDtos",
            "com.banking.backend.portal.dto.PortalDtos",
            "com.banking.backend.workspace.dto.WorkspaceEntityDtos");

    private final JsonMapper mapper = JsonMapper.builder().build();

    @Test
    void dtoFieldNamesMatchEntityJsonAndHideStoragePath() throws Exception {
        int checked = 0;
        for (String holder : DTO_HOLDERS) {
            for (Class<?> dto : Class.forName(holder).getDeclaredClasses()) {
                Method from = dto.getMethod("from", findFromParam(dto));
                Class<?> entityType = from.getParameterTypes()[0];
                Constructor<?> ctor = entityType.getDeclaredConstructor();
                ctor.setAccessible(true);
                Object entity = ctor.newInstance();
                Set<String> entityKeys = keys(entity);
                entityKeys.remove("storagePath");
                Set<String> dtoKeys = keys(from.invoke(null, entity));
                assertThat(dtoKeys).as(dto.getSimpleName()).isEqualTo(entityKeys).doesNotContain("storagePath");
                checked++;
            }
        }
        assertThat(checked).isEqualTo(24);
    }

    private static Class<?> findFromParam(Class<?> dto) {
        for (Method m : dto.getDeclaredMethods()) {
            if (m.getName().equals("from") && Modifier.isStatic(m.getModifiers())) {
                return m.getParameterTypes()[0];
            }
        }
        throw new IllegalStateException("no from() on " + dto);
    }

    private Set<String> keys(Object value) {
        return new HashSet<>(mapper.readTree(mapper.writeValueAsString(value)).propertyNames());
    }
}
