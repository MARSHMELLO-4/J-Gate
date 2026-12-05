package in.aman.jgate.management.service;


import in.aman.jgate.management.Repsitory.ControlPlaneAuditRepository;
import in.aman.jgate.management.entity.ControlPlaneAuditRecord;
import in.aman.jgate.management.entity.Organization;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.time.LocalDateTime;

@Service
public class AuditService {

    private final ControlPlaneAuditRepository controlPlaneAuditRepository;

    public AuditService(
            ControlPlaneAuditRepository controlPlaneAuditRepository
    ) {
        this.controlPlaneAuditRepository = controlPlaneAuditRepository;
    }

    public void record(Organization organization,
                       String action,
                       String resourceType,
                       String resourceId,
                       Long startedAt, String details){
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();

        String actor = authentication == null ? "system" : authentication.getName();

        ControlPlaneAuditRecord record = new ControlPlaneAuditRecord();
        record.setOrganization(organization);
        record.setActor(actor);
        record.setAction(action);
        record.setResourceType(resourceType);
        record.setResourceId(resourceId);
        record.setCorrelationId(getCorrelationId());
        record.setDurationMs((System.nanoTime() - startedAt) / 1000000);
        record.setResult("SUCCESS");
        record.setDetails(details);
        record.setCreatedAt(LocalDateTime.now());

        controlPlaneAuditRepository.save(record);
    }

    //we can get the correlation i ffrom the req context
    private String getCorrelationId() {
        if(!(RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes)) {
            return null;
        }

        //getting the request from the context holder
        HttpServletRequest request = ((ServletRequestAttributes) RequestContextHolder
                .getRequestAttributes()).getRequest();

        return request.getHeader("X-Correlation-ID");
    }


}
