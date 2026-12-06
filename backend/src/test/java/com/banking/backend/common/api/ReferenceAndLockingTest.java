package com.banking.backend.common.api;

import com.banking.backend.common.reference.ReferenceGenerator;
import com.banking.backend.common.reference.ReferenceGenerator.Ref;
import com.banking.backend.examination.ExaminationEntity;
import com.banking.backend.examination.ExaminationRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.orm.ObjectOptimisticLockingFailureException;

import java.time.Year;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
class ReferenceAndLockingTest {

    @Autowired
    private ReferenceGenerator references;

    @Autowired
    private ExaminationRepository examinations;

    @Autowired
    private GlobalExceptionHandler exceptionHandler;

    @Test
    void referencesComeFromSequencesAndUseTheCurrentYear() {
        String a = references.next(Ref.EXAMINATION);
        String b = references.next(Ref.EXAMINATION);
        assertThat(a).matches("EXM-" + Year.now().getValue() + "-\\d{4,}");
        assertThat(a).isNotEqualTo(b);
        assertThat(references.next(Ref.PLAN, 2031)).startsWith("PLAN-2031-");
        assertThat(references.nextStaffId()).matches("REG-\\d{4,}");
    }

    @Test
    void staleWriteIsRejectedAndMappedTo409() {
        ExaminationEntity first = examinations.findAll().getFirst();
        ExaminationEntity stale = examinations.findById(first.getId()).orElseThrow();
        ExaminationEntity fresh = examinations.findById(first.getId()).orElseThrow();

        fresh.setScopeSummary("updated by user A");
        examinations.saveAndFlush(fresh);

        stale.setScopeSummary("updated by user B from a stale copy");
        assertThatThrownBy(() -> examinations.saveAndFlush(stale))
                .isInstanceOf(ObjectOptimisticLockingFailureException.class);

        var response = exceptionHandler.handleOptimisticLock(
                new ObjectOptimisticLockingFailureException(ExaminationEntity.class, first.getId()),
                new MockHttpServletRequest("POST", "/api/v1/examinations/x/stage"));
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
    }
}
